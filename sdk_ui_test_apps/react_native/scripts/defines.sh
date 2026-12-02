#!/usr/bin/env bash
#
# Resolves a brand's config into the flat defines file the toolchain reads.
#
#   scripts/defines.sh go qa      one environment
#   scripts/defines.sh go         every environment go declares
#   scripts/defines.sh            every environment of every brand
#
# Each run writes build/config/<flavour>.<env>.json and prints its path, so the
# whole of a caller's business with a brand is one substitution:
#
#   flutter run --dart-define-from-file="$(scripts/defines.sh go dev)"
#
# ─── Why there is a step here at all ──────────────────────────────────────────
#
# A brand is one file — config/<flavour>/config.json — carrying everything about
# it: identity, servers, pins, palette, features, who its builds go to, and the
# environments it ships in. That file is *nested*, and it has to be, because
# that is what lets an environment say only what makes it different:
#
#   { "FLAVOR": "go", ...,           <- true in every environment
#     "distribution": { ... },       <- who the builds go to
#     "environments": {
#       "qa":   { "APP_NAME": "Halo.Go (QA)", ... },
#       "prod": { "APP_NAME": "Halo.Go (PROD)", ... } } }
#
# `--dart-define-from-file` takes a *flat* map, one entry per define. So this
# script is the join between the two shapes and the only place that join
# happens: everything that used to read config/<flavour>/environment/<env>.json
# reads what this writes instead, and none of it had to learn the nesting.
#
# ─── What resolves ────────────────────────────────────────────────────────────
#
# The brand's own keys, then the environment's over them — last writer wins, so
# an environment overrides a shared value by naming it.
#
# Objects are not defines and are skipped: that is what makes `distribution`
# (and `environments` itself) part of the same file without leaking into the
# build. A rule rather than a list of names, so a second structured block needs
# no change here. A `// note` and the `$schema` line are skipped on the same
# terms — both are for whoever is reading or editing the file, and neither is a
# value the build has any use for.
#
# ─── Lists ────────────────────────────────────────────────────────────────────
#
# A list of scalars *is* a define: it resolves to its entries joined with
# commas, which is the shape `--dart-define` has and the shape the app reads —
# for anything a brand would rather write one item to a line than inside one
# long string.
#
# And it is the kind of value an environment **extends** rather than replaces,
# because a second entry is another entry, where a second APP_NAME is not more
# app name.
#
# ─── support ──────────────────────────────────────────────────────────────────
#
# A second nested value that resolves: where a merchant turns for help (the
# help centre's rows, the terms, the support page). An environment's are laid
# over the brand's by name, and the merged object goes out as one JSON string,
# the SUPPORT define, which Env decodes. JSON rather than a list, because an
# address may hold a comma.
#
#   "support": { "phone": "0800 654 000", "email": "vps@xlink.co.za" }
#
# A list inside it (`showOnly`) goes out comma-joined, as FEATURES does, so
# every value Env reads from the block is a string.
#
# ─── FEATURES ─────────────────────────────────────────────────────────────────
#
# A nested value that resolves, and one of the two keys this script knows
# by name. A brand declares its features as a *tree* — a map of top-level feature
# to `true`, `false`, or the sub-features it carves back out — so that a
# sub-feature has nowhere to be written but inside its parent, and `-basket`
# with no `tap` around it cannot be said at all. See HDValue.features.
#
#   "FEATURES": { "auth": true, "tap": ["-basket"],      <- the brand
#                 "pushToTerminal": ["-terminals"] },
#   "environments": { "qa": { "FEATURES": { "pushToTerminal": ["terminals"] } } }
#
# The two trees merge key by key, and two lists under one key append — so that
# `qa` reads as the one thing it changes. Flattened, in order, that is
#
#   auth,tap,-basket,pushToTerminal,-terminals,terminals
#
# which HDFeature.parse reads last-writer-wins, putting the Terminals screen
# back. A `false` emits nothing rather than `-name`: a feature that was never
# added needs no removing. The same flattening is HDFeature.tokens, for the
# tools that read a brand's config without coming through here.
#
set -euo pipefail

readonly ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! command -v jq > /dev/null; then
    echo "jq is not installed — brew install jq" >&2
    exit 1
fi

readonly FLAVOUR="${1:-}"
readonly ENVIRONMENT="${2:-}"
readonly OUT="build/config"

# A brand is a directory with a config.json in it, and an environment is a key
# in that file — so both lists are read off the configs themselves rather than
# kept here, and adding either stays what the README says it is.
brands() {
    find config -mindepth 2 -maxdepth 2 -name config.json \
        | sed 's|^config/||;s|/config.json$||' | sort
}

environments() {
    # `//`-prefixed keys are comments, not environments — the same rule the
    # `plain` filter below applies to every other key. A brand that comments an
    # environment out (`"// qa": {…}`) is saying "not this one yet", so it must
    # not be built; without this filter the sweep tried to write
    # `howler.// qa.json` and failed on the path.
    jq -r '.environments | keys[] | select(startswith("//") | not)' \
        "config/$1/config.json"
}

# Every brand and environment there is, one "flavour/env" per line — what the
# failures below offer when they can't find the one they were asked for.
available() {
    local flavour
    while IFS= read -r flavour; do
        environments "$flavour" | sed "s|^|  $flavour/|"
    done < <(brands)
}

resolve() {
    local flavour="$1" environment="$2"
    local config="config/$flavour/config.json"

    if ! jq -e --arg env "$environment" 'has("environments")
        and (.environments | has($env))' "$config" > /dev/null; then
        echo "$flavour declares no '$environment' environment" >&2
        echo "It has:" >&2
        environments "$flavour" | sed "s|^|  $flavour/|" >&2
        return 1
    fi

    local defines="$OUT/$flavour.$environment.json"
    mkdir -p "$OUT"
    # `def plain` is the "objects are not defines" rule from the header,
    # applied to both halves of the merge so a structured block is skipped
    # wherever it appears — FEATURES and support included, which are put back
    # by hand below as the two nested values that resolve. A list of objects is skipped too,
    # since there is no honest way to join one into a define. Two kinds of key
    # go with them: a `// note` is for whoever reads the file, and `$schema`
    # names the generated schema that types it while it is written (schema/).
    # Neither is a value the build wants, and both used to arrive as defines.
    # `merge` is the last-writer-wins join, with the list rule from the header:
    # two lists under one key concatenate, everything else is overwritten. It
    # is the same rule for the whole document and for the FEATURES tree, which
    # is why it is one definition used twice.
    # `tokens` flattens that tree the way HDFeature.tokens does.
    # `flat` is the last step: every surviving list becomes the
    # comma-separated string --dart-define takes.
    # `|| return 1` and not `set -e`: this is a function called as
    # `resolve ... || status=1`, and set -e is suspended for the whole body of a
    # function used that way. Without it a failed jq would leave a truncated
    # defines file behind *and* have its path printed as if it were good.
    if ! jq --arg env "$environment" '
        def plain: to_entries
            | map(select((.key | (startswith("//") or startswith("$")) | not)
                and (.value | type != "object")
                and (.value | type != "array" or all(.[]; type == "string"
                    or type == "number" or type == "boolean"))))
            | from_entries;
        def merge($base; $over): reduce ($over | to_entries[]) as $key ($base;
            if (.[$key.key] | type) == "array" and ($key.value | type) == "array"
            then .[$key.key] += $key.value
            else .[$key.key] = $key.value
            end);
        def tokens: to_entries | map(
            if (.value | type) == "boolean"
            then (if .value then [.key] else [] end)
            else [.key] + .value
            end) | add // [];
        def flat: with_entries(
            if (.value | type) == "array"
            then .value |= (map(tostring) | join(","))
            else . end);
        . as $doc
        | ($doc.environments[$env]) as $block
        | merge($doc | plain; $block | plain)
        | (if ($doc.FEATURES // $block.FEATURES) == null then .
           else .FEATURES = (merge($doc.FEATURES // {}; $block.FEATURES // {})
                             | tokens | join(","))
           end)
        | (if ($doc.support // $block.support) == null then .
           else .SUPPORT = (($doc.support // {}) + ($block.support // {})
                            | map_values(if type == "array" then join(",")
                                         else . end)
                            | tojson)
           end)
        | flat
    ' "$config" > "$defines"; then
        rm -f "$defines"
        return 1
    fi

    echo "$defines"
}

# Which brands this run covers, and which of their environments: the ones named,
# else all of them. Same scoping idea as scripts/config.sh — the arguments narrow
# the sweep rather than switching it on.
if [[ -n "$FLAVOUR" && ! -f "config/$FLAVOUR/config.json" ]]; then
    echo "No such brand: $FLAVOUR (looked for config/$FLAVOUR/config.json)" >&2
    echo "Available:" >&2
    available >&2
    exit 1
fi

status=0
while IFS= read -r flavour; do
    while IFS= read -r environment; do
        resolve "$flavour" "$environment" || status=1
    done < <([[ -n "$ENVIRONMENT" ]] && echo "$ENVIRONMENT" || environments "$flavour")
done < <([[ -n "$FLAVOUR" ]] && echo "$FLAVOUR" || brands)

exit "$status"
