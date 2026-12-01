#!/usr/bin/env node
/**
 * Bundles the developer-portal files for token Method C (sign the JWT on the
 * device, the way the MAUI test app does it).
 *
 * Reads, from dev-token/ (both git-ignored):
 *   config.json       Issuer, Username, MerchantId, Host, Aud, Ksk from the portal
 *   private_key.pem   the private key the portal downloads
 *
 * and writes build/config/dev-token.json, which src/devToken.ts imports. When
 * a file is missing or still holds placeholders, it writes `configured: false`
 * with the reason, so the app still builds and the Pay screen says what's missing.
 *
 * Usage: node tool/generate-dev-token.js [debug|release]
 * A release build never carries the key, matching the MAUI app.
 *
 * Never prints the key or any config value.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const mode = process.argv[2] === 'release' ? 'release' : 'debug';
const dir = path.join(root, 'dev-token');
const configPath = path.join(dir, 'config.json');
const keyPath = path.join(dir, 'private_key.pem');
const outPath = path.join(root, 'build', 'config', 'dev-token.json');

const KEYS = ['issuer', 'username', 'merchantId', 'host', 'aud', 'ksk'];

function result() {
  if (mode === 'release') {
    return {
      configured: false,
      reason: 'Release build: the private key is only bundled in debug builds.',
    };
  }
  if (!fs.existsSync(configPath)) {
    return {
      configured: false,
      reason: 'Copy dev-token/config.example.json to dev-token/config.json and fill it in.',
    };
  }
  let config;
  try {
    config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  } catch (error) {
    return { configured: false, reason: `dev-token/config.json is not valid JSON (${error.message}).` };
  }
  const missing = KEYS.filter((key) => {
    const value = config[key];
    return typeof value !== 'string' || value.trim() === '' || value.includes('{{');
  });
  if (missing.length > 0) {
    return { configured: false, reason: `dev-token/config.json is missing: ${missing.join(', ')}.` };
  }
  if (!fs.existsSync(keyPath)) {
    return { configured: false, reason: 'Save your portal private key as dev-token/private_key.pem.' };
  }
  const privateKeyPem = fs.readFileSync(keyPath, 'utf8').trim();
  if (!/-----BEGIN (RSA )?PRIVATE KEY-----/.test(privateKeyPem)) {
    return { configured: false, reason: 'dev-token/private_key.pem is not a PEM private key.' };
  }
  const picked = {};
  for (const key of KEYS) {
    picked[key] = config[key].trim();
  }
  return { configured: true, config: picked, privateKeyPem };
}

const out = result();
fs.mkdirSync(path.dirname(outPath), { recursive: true });
// Only rewrite when the content changed, so Metro doesn't reload for nothing.
const text = `${JSON.stringify(out, null, 2)}\n`;
if (!fs.existsSync(outPath) || fs.readFileSync(outPath, 'utf8') !== text) {
  fs.writeFileSync(outPath, text, { mode: 0o600 });
}
console.log(
  out.configured
    ? `dev-token: configured (${mode})`
    : `dev-token: not configured (${mode}) — ${out.reason}`,
);
