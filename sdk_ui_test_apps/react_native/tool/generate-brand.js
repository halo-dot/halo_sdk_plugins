#!/usr/bin/env node
'use strict';

// =============================================================================
// generate-brand.js — the SDK-brand slice of halo_verse's brand pipeline,
// ported to Node for the React Native host app.
//
// WHAT THIS IS
// ------------
// halo_verse (Flutter) generates, at build time, the file `sdk_ui` reads cold
// on every bring-up: `assets/halo/brand.json`. It also ships the brand's two
// marks (`logo.svg`, `icon.svg`). That generation lives in
//   halo_verse/tool/brand.dart  ->  void _androidAssets(defines, brand, out)
// (around line 2070). This script re-implements ONLY that function's
// SDK-brand slice. It does NOT port app-icon generation, launch screens,
// i10n/lang overrides, fonts, or any Flutter `assets/brand/` rendering —
// those are out of scope for the RN host (see Phase 2 plan).
//
// WHY NODE
// --------
// The host app has Node (RN tooling) and no Dart. A future React halo_verse is
// JS/TS, so this is the natural home. The script has ZERO npm dependencies —
// only Node built-ins (fs, path, child_process).
//
// HOW IT RESOLVES CONFIG
// ----------------------
// The brand's config is nested (brand keys + a per-environment block). The
// flattening into a flat defines map is done by the portable resolver
//   scripts/defines.sh <flavour> <env>
// (a verbatim copy of halo_verse/scripts/defines.sh — bash + jq). We invoke it
// and read the flat `build/config/<flavour>.<env>.json` it writes. If that
// resolver cannot be run (no bash/jq), we fall back to resolving the env block
// and flattening FEATURES in JS, mirroring defines.sh's merge+flatten rules.
//
// USAGE
//   node tool/generate-brand.js [flavour] [env]      (default: go qa)
//
// OUTPUT
//   android/app/build/generated/brand/assets/halo/brand.json
//   android/app/build/generated/brand/assets/halo/logo.svg
//   android/app/build/generated/brand/assets/halo/icon.svg
// Gradle registers that generated `assets` dir as a `main` srcDir, so the
// asset merge lands `halo/brand.json` + marks in the APK. The SDK opens the
// brand with context.getAssets().open("halo/brand.json") and opens the marks
// by the path brand.json names (verbatim, via AssetManager) — so for an RN
// host the paths are the real APK asset paths "halo/logo.svg" / "halo/icon.svg"
// with NO `flutter_assets/` prefix (that prefix only exists in a Flutter APK).
// =============================================================================

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

// Repo root = host app root (this file lives at <root>/tool/generate-brand.js).
const ROOT = path.resolve(__dirname, '..');

// -----------------------------------------------------------------------------
// Args: flavour + env, defaulting to go / qa (the plan's default).
// -----------------------------------------------------------------------------
const FLAVOUR = process.argv[2] || 'go';
const ENV = process.argv[3] || 'qa';

// =============================================================================
// Step 1 — resolve the flat defines map.
//
// Primary path mirrors halo_verse: run scripts/defines.sh, which writes
// build/config/<flavour>.<env>.json (brand keys, then the env block over them,
// lists comma-joined, FEATURES flattened to a comma string). We read that.
// Fallback path (no bash/jq): read config/<flavour>/config.json and resolve
// the env + flatten FEATURES ourselves, replicating defines.sh's rules.
// =============================================================================
function resolveDefinesViaScript() {
  // defines.sh prints the path it wrote; capture it.
  const out = execFileSync('bash', ['scripts/defines.sh', FLAVOUR, ENV], {
    cwd: ROOT,
    encoding: 'utf8',
  }).trim();
  const file = path.resolve(ROOT, out);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

// Fallback resolver — same shape defines.sh produces, implemented in JS.
// Mirrors defines.sh: scalar/scalar-list brand keys, then env block over them;
// a `$schema` / `// note` key is skipped; objects are skipped; lists are
// comma-joined; FEATURES is merged key-by-key (two lists under one key append)
// and flattened via the same `tokens` rule; `support` is JSON-stringified.
function resolveDefinesInJs() {
  const config = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'config', FLAVOUR, 'config.json'), 'utf8'),
  );
  const block = (config.environments || {})[ENV] || {};

  // "objects are not defines and are skipped" — defines.sh `def plain`.
  const isDefine = (key, value) => {
    if (key.startsWith('//') || key.startsWith('$')) return false;
    if (value === null) return true;
    if (Array.isArray(value)) {
      return value.every(
        (v) =>
          typeof v === 'string' ||
          typeof v === 'number' ||
          typeof v === 'boolean',
      );
    }
    return typeof value !== 'object';
  };

  const flat = {};
  const absorb = (src) => {
    for (const [k, v] of Object.entries(src)) {
      if (!isDefine(k, v)) continue;
      flat[k] = Array.isArray(v) ? v.join(',') : v; // last-writer-wins
    }
  };
  absorb(config); // brand keys
  absorb(block); // env over them

  // FEATURES: merge brand tree with env tree (lists under one key append),
  // then flatten with the `tokens` rule (defines.sh `def tokens`).
  const brandFeatures = config.FEATURES;
  const envFeatures = block.FEATURES;
  if (brandFeatures || envFeatures) {
    const merged = { ...(brandFeatures || {}) };
    for (const [k, v] of Object.entries(envFeatures || {})) {
      merged[k] =
        Array.isArray(merged[k]) && Array.isArray(v)
          ? [...merged[k], ...v]
          : v;
    }
    const tokens = [];
    for (const [k, v] of Object.entries(merged)) {
      if (v === true) tokens.push(k);
      else if (v === false) continue; // false emits nothing, never `-name`
      else if (Array.isArray(v)) tokens.push(k, ...v.map(String));
    }
    flat.FEATURES = tokens.join(',');
  }
  return flat;
}

let defines;
try {
  defines = resolveDefinesViaScript();
} catch (e) {
  process.stderr.write(
    `[generate-brand] scripts/defines.sh unavailable (${e.message}); ` +
      `falling back to in-JS resolution\n`,
  );
  defines = resolveDefinesInJs();
}

// -----------------------------------------------------------------------------
// define(key, fallback) — brand.dart's helper: trimmed value, or fallback when
// null/empty. Mirrors `String define(key, [fallback=''])` in _androidAssets.
// -----------------------------------------------------------------------------
function define(key, fallback = '') {
  const raw = defines[key];
  const value = raw == null ? null : String(raw).trim();
  return value == null || value === '' ? fallback : value;
}

// =============================================================================
// Palette — mirrors Brand.read's `ink(key, fallback)` + the `palette(p)` map in
// _androidAssets (brand.dart ~2085). Go defines NO colour keys, so every value
// below is a hardcoded fallback, exactly as brand.dart's `ink(...)` fallbacks.
//
// argb form: a define value `0xAARRGGBB` (or `#AARRGGBB`) -> strip the `0x`/`#`
// prefix -> prepend `#`  => `#AARRGGBB` (Android alpha-first order). This is
// Ink.argb. NOT the SVG `#RRGGBBAA` form — brand.json's palette is always argb.
// =============================================================================
function ink(key, fallback) {
  // Brand.read: `'#' + value.replaceFirst('0x','').replaceFirst('#','')`.
  const value = define(key, fallback);
  return '#' + value.replace(/^0x/, '').replace(/^#/, '');
}

// Accents are the brand's on either theme (HDColorScheme); tertiary falls back
// to secondary, accent to primary — exactly Brand.read's chain.
const primary = ink('PRIMARY', '0xFF7431D7');
const secondary = ink('SECONDARY', '0xFFF30F4A');
const tertiary = ink('TERTIARY', secondary.replace(/^#/, '0x')); // defaults to secondary
const accent = ink('ACCENT', primary.replace(/^#/, '0x')); // defaults to primary
const error = ink('ERROR', '0xFFFF647C');
const onPrimary = ink('ON_PRIMARY', '0xFFFFFFFF');

// Light surfaces + their ink/outline (Brand.read light scheme).
const light = {
  primary,
  secondary,
  tertiary,
  accent,
  surface: ink('SURFACE', '0xFFFFFFFF'),
  onSurface: ink('ON_SURFACE', '0xFF000000'),
  onPrimary,
  outline: ink('OUTLINE', '0xFFEAEAEA'),
  error,
};

// Dark surfaces (Brand.read dark scheme); accents unchanged (brand's on either).
const dark = {
  primary,
  secondary,
  tertiary,
  accent,
  surface: ink('SURFACE_DARK', '0xFF121212'),
  onSurface: ink('ON_SURFACE_DARK', '0xFFFFFFFF'),
  onPrimary,
  outline: ink('OUTLINE_DARK', '0xFF2E2E2E'),
  error,
};

// palette(p) emits keys in THIS order (brand.dart ~2085) — matched exactly so
// the output is byte-comparable with halo_verse's generated brand.json.
function paletteMap(p) {
  return {
    primary: p.primary,
    secondary: p.secondary,
    tertiary: p.tertiary,
    accent: p.accent,
    surface: p.surface,
    onSurface: p.onSurface,
    onPrimary: p.onPrimary,
    outline: p.outline,
    error: p.error,
  };
}

// =============================================================================
// Scheme logos — mirrors HDSchemeLogo (lib/core/features.dart ~995) and the
// `schemeLogos` block in _androidAssets. Enum order is fixed:
//   nfc, visa, mastercard, amex, discover, elo
// HDSchemeLogo.from(SCHEME_LOGOS): a non-empty list returns exactly the named
// set; empty/absent -> the whole set. _androidAssets then emits EVERY enum
// value as `name: set.has(name)` (the SDK defaults all six true, so a mark left
// out would stay on — we must say each one either way).
// =============================================================================
const SCHEME_LOGO_ORDER = ['nfc', 'visa', 'mastercard', 'amex', 'discover', 'elo'];

function resolveSchemeLogos() {
  // define('SCHEME_LOGOS', HDSchemeLogo.tokens) — fallback is the whole set.
  const csv = define('SCHEME_LOGOS', SCHEME_LOGO_ORDER.join(','));
  const named = new Set(
    csv
      .split(',')
      .map((n) => n.trim().toLowerCase())
      .filter((n) => n.length > 0),
  );
  for (const n of named) {
    if (!SCHEME_LOGO_ORDER.includes(n)) {
      throw new Error(`SCHEME_LOGOS names an unknown mark: ${n}`);
    }
  }
  const set = named.size === 0 ? new Set(SCHEME_LOGO_ORDER) : named;
  const out = {};
  for (const name of SCHEME_LOGO_ORDER) out[name] = set.has(name);
  return out;
}

// =============================================================================
// Feature resolution — a faithful port of HDFeature in lib/core/features.dart.
//
// `parent` map (features.dart ~517) — only the features _androidAssets reads
// (and their ancestors) need to be represented, but we port the full relevant
// subtrees so isLive's parent-chain walk is correct:
//   keypad|paymentRef|currency|scanToPay|tipping|basket|sheetCheckout|txResult -> tap
//   receivePush|terminals -> pushToTerminal
//   share|qr|print -> receipt
//   bluetooth|nfc -> print
//   email|sms -> share
//   analytics|crashReports -> telemetry
// Everything else used here (tap, pushToTerminal, receipt, telemetry, dcc) is
// top-level (parent null).
//
// Semantics (features.dart `parse` + `isLive`):
//   - tokens read in order, last writer wins;
//   - naming a feature enables it AND its whole descendant subtree;
//   - `-name` removes the feature AND its descendants;
//   - a feature isLive only if it and its WHOLE parent chain are enabled.
//   - FEATURES absent entirely -> every feature on (handled below).
// =============================================================================
const PARENT = {
  keypad: 'tap',
  paymentRef: 'tap',
  currency: 'tap',
  scanToPay: 'tap',
  tipping: 'tap',
  basket: 'tap',
  sheetCheckout: 'tap',
  txResult: 'tap',
  receivePush: 'pushToTerminal',
  terminals: 'pushToTerminal',
  share: 'receipt',
  qr: 'receipt',
  print: 'receipt',
  bluetooth: 'print',
  nfc: 'print',
  email: 'share',
  sms: 'share',
  analytics: 'telemetry',
  crashReports: 'telemetry',
};

// children = inverse of PARENT; descendants = recursive children. This is the
// subtree naming a parent switches on (features.dart `descendants`).
function descendantsOf(feature) {
  const out = new Set();
  const stack = Object.keys(PARENT).filter((f) => PARENT[f] === feature);
  while (stack.length) {
    const f = stack.pop();
    if (out.has(f)) continue;
    out.add(f);
    for (const child of Object.keys(PARENT)) {
      if (PARENT[child] === f) stack.push(child);
    }
  }
  return out;
}

// parse(tokens): opt-out semantics, last writer wins (features.dart ~648).
function parseFeatures(tokens) {
  const enabled = new Set();
  for (let token of tokens) {
    token = token.trim();
    if (token === '') continue;
    if (token.startsWith('-')) {
      const f = token.slice(1);
      enabled.delete(f);
      for (const d of descendantsOf(f)) enabled.delete(d);
    } else {
      enabled.add(token);
      for (const d of descendantsOf(token)) enabled.add(d);
    }
  }
  return enabled;
}

// FEATURES: absent entirely means every feature on (HDFeature.from(null)). We
// cannot enumerate "every feature" without the full enum, but for the keys
// _androidAssets reads we only need the ones Go declares — and Go DOES declare
// FEATURES, so `defines.FEATURES` is a non-empty string here. If it were
// genuinely absent we treat every feature this generator asks about as on.
const FEATURES_DECLARED = defines.FEATURES != null;
const enabledSet = FEATURES_DECLARED
  ? parseFeatures(String(defines.FEATURES).split(','))
  : null; // null sentinel = "everything on"

// isLive(feature): feature + whole parent chain enabled (features.dart ~670).
function has(feature) {
  if (enabledSet === null) return true; // FEATURES absent -> all on
  for (let f = feature; f != null; f = PARENT[f] || null) {
    if (!enabledSet.has(f)) return false;
  }
  return true;
}

// =============================================================================
// autoClose — mirrors _autoClose (brand.dart ~2288): 30 when unset; otherwise a
// whole number of seconds >= 0, else a build failure.
// =============================================================================
function autoClose() {
  const declared = define('AUTO_CLOSE');
  if (declared === '') return 30;
  const n = Number(declared);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`AUTO_CLOSE is a whole number of seconds, 0 or more: ${declared}`);
  }
  return n;
}

// =============================================================================
// style — brand.dart emits `brand.style.spelling` with '-'->'_' uppercased.
// Go sets no STYLE, so HDStyle default is HORIZONTAL -> "HORIZONTAL".
// (We do not port HDStyle's full spelling table; Go uses the default. If STYLE
// is set we uppercase+underscore it, which matches the common spellings.)
// =============================================================================
function style() {
  const declared = define('STYLE');
  if (declared === '') return 'HORIZONTAL'; // HDStyle default
  return declared.replace(/-/g, '_').toUpperCase();
}

// =============================================================================
// currencies — brand.dart emits `currencies` ONLY when the brand narrows below
// the full HDCurrency set. Go = [ZAR] is narrower, so emit ["ZAR"]. We detect
// "narrowed" by: SCHEME-like — the define is present and non-empty. (The full
// HDCurrency set is large; Go's single ZAR is unambiguously narrower.)
// languages/language/gradient are omitted for Go (see plan F7) — not emitted.
// =============================================================================
function currencies() {
  const csv = define('CURRENCIES');
  if (csv === '') return null; // absent -> full set -> omit
  return csv
    .split(',')
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
}

// =============================================================================
// Build the brand.json object — keys and field ORDER exactly as _androidAssets
// emits them (brand.dart ~2146 onward). Optional keys are included only when
// their condition holds (brand.dart `if (...) 'key': ...`).
// =============================================================================
const brand = {};

// themeMode: define('THEME_MODE','system').toUpperCase() -> Go unset -> SYSTEM.
brand.themeMode = define('THEME_MODE', 'system').toUpperCase();

// style: see style() above.
brand.style = style();

// gradient: only if GRADIENT ramp set — Go: omit. (not emitted)
// language: only if LANGUAGE set — Go: omit. (not emitted)
// languages: only if narrowed below full HDLanguage set — Go: omit. (not emitted)

// currencies: only when narrowed — Go narrows to ZAR.
const takes = currencies();
if (takes && takes.length) brand.currencies = takes;

// shape: constant 24 (HDTheme default, brand.dart ~2203).
brand.shape = 24;

// logo/icon: the mark paths. For an RN host there is NO flutter_assets/ dir;
// the SDK opens these verbatim via AssetManager relative to the APK assets
// root. We ship them beside brand.json under `halo/`, so the paths are:
brand.logo = 'halo/logo.svg';
brand.icon = 'halo/icon.svg';

// font: OMITTED. brand.dart emits a `font` block only when the brand bundles
// font files (or pins a platform family); the RN host ships no fonts and uses
// the default font, so we omit it (plan F3). We do NOT build font machinery.

// light / dark palette maps (order fixed by paletteMap).
brand.light = paletteMap(light);
brand.dark = paletteMap(dark);

// schemeLogos: all six enum keys in order, each true/false.
brand.schemeLogos = resolveSchemeLogos();

// scheme: define('FLAVOR','go').
brand.scheme = define('FLAVOR', 'go');

// kernel / kernelPins: only when non-empty (brand.dart `if (...).isNotEmpty`).
const kernel = define('KERNEL_URL');
if (kernel !== '') brand.kernel = kernel;
const kernelPin = define('KERNEL_PIN');
if (kernelPin !== '') brand.kernelPins = kernelPin;

// presentation: SHEET when sheetCheckout is live, else FULL_SCREEN.
brand.presentation = has('sheetCheckout') ? 'SHEET' : 'FULL_SCREEN';

// showTransactionResult: an object when txResult is live, else `false`.
//   share: [email?, sms?] when `share` live, else []
//   qr: bool
//   print: [nfc?, bluetooth?] when `print` live, else false
//   autoClose: int (default 30)
// (brand.dart ~2248)
brand.showTransactionResult = has('txResult')
  ? {
      share: has('share')
        ? [...(has('email') ? ['email'] : []), ...(has('sms') ? ['sms'] : [])]
        : [],
      qr: has('qr'),
      print: has('print')
        ? [...(has('nfc') ? ['nfc'] : []), ...(has('bluetooth') ? ['bluetooth'] : [])]
        : false,
      autoClose: autoClose(),
    }
  : false;

// The trailing feature flags (brand.dart ~2270).
brand.receivePush = has('receivePush');
brand.dcc = has('dcc');
brand.analytics = has('analytics');
brand.crashReports = has('crashReports');

// =============================================================================
// Write the three assets to the generated build dir Gradle merges.
// =============================================================================
const OUT_DIR = path.join(
  ROOT,
  'android',
  'app',
  'build',
  'generated',
  'brand',
  'assets',
  'halo',
);
fs.mkdirSync(OUT_DIR, { recursive: true });

// brand.json — pretty-printed, trailing newline (matches halo_verse _json).
const brandJsonPath = path.join(OUT_DIR, 'brand.json');
fs.writeFileSync(brandJsonPath, JSON.stringify(brand, null, 2) + '\n', 'utf8');

// Marks — copied UNRESOLVED (templated {{PRIMARY}} etc.); the SDK resolves the
// mustache placeholders against the palette at render time (HDComponentsKt).
const marksSrc = path.join(ROOT, 'config', FLAVOUR, 'assets');
fs.copyFileSync(path.join(marksSrc, 'logo.svg'), path.join(OUT_DIR, 'logo.svg'));
fs.copyFileSync(path.join(marksSrc, 'icon.svg'), path.join(OUT_DIR, 'icon.svg'));

process.stdout.write(
  `[generate-brand] ${FLAVOUR}/${ENV} -> ${path.relative(ROOT, brandJsonPath)}\n` +
    `[generate-brand] marks: halo/logo.svg, halo/icon.svg\n`,
);
