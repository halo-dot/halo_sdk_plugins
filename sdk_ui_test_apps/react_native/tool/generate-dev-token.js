#!/usr/bin/env node
/**
 * Bundles dev-token/config.json (git-ignored) into debug builds as
 * build/config/dev-token.json, which src/devToken.ts imports. Release builds,
 * and builds without the file, get `{}`.
 *
 * Usage: node tool/generate-dev-token.js [debug|release]
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const release = process.argv[2] === 'release';
const configPath = path.join(root, 'dev-token', 'config.json');
const outPath = path.join(root, 'build', 'config', 'dev-token.json');

const text = !release && fs.existsSync(configPath) ? fs.readFileSync(configPath, 'utf8') : '{}';
JSON.parse(text);

fs.mkdirSync(path.dirname(outPath), { recursive: true });
if (!fs.existsSync(outPath) || fs.readFileSync(outPath, 'utf8') !== text) {
  fs.writeFileSync(outPath, text, { mode: 0o600 });
}
console.log(`dev-token: ${text === '{}' ? 'not bundled' : 'bundled'} (${release ? 'release' : 'debug'})`);
