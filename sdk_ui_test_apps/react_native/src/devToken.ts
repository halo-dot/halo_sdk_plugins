/**
 * Method C — sign the JWT on the device from the developer-portal files, the
 * way the MAUI test app does it (HaloSdkUi.Example/JwtToken.cs).
 *
 * The portal values and private key live in dev-token/ (git-ignored) and are
 * bundled into debug builds by tool/generate-dev-token.js as
 * build/config/dev-token.json. This module signs a fresh RS512 JWT from them,
 * with the same header and claims as the MAUI app, and re-signs when the
 * current one is within a minute of expiring.
 *
 * For this test harness only: a real host signs its JWTs on its own backend
 * and never ships a private key in an app.
 */
import { KEYUTIL, KJUR, RSAKey } from 'jsrsasign';

import devTokenFile from '../build/config/dev-token.json';

interface DevTokenConfig {
  issuer: string;
  username: string;
  merchantId: string;
  host: string;
  aud: string;
  ksk: string;
}

type DevTokenFile =
  | { configured: true; config: DevTokenConfig; privateKeyPem: string }
  | { configured: false; reason: string };

const file = devTokenFile as unknown as DevTokenFile;

/** How long each signed token lives, as in the MAUI app. */
const LIFETIME_SECONDS = 15 * 60;
/** Re-sign this long before expiry, so the SDK never gets a token about to lapse. */
const EXPIRY_SKEW_SECONDS = 60;

let cached: { jwt: string; exp: number } | null = null;

/** Whether the portal files were bundled into this build. */
export function isConfigured(): boolean {
  return file.configured;
}

/** A one-line status for the Pay screen: who it signs for, or what's missing. */
export function status(): string {
  return file.configured
    ? `Ready: signs as ${file.config.username} for merchant ${file.config.merchantId}`
    : file.reason;
}

function sign(config: DevTokenConfig, privateKeyPem: string): { jwt: string; exp: number } {
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + LIFETIME_SECONDS;
  const header = { alg: 'RS512', typ: 'JWT' };
  const payload = {
    iat,
    exp,
    iss: config.issuer,
    sub: config.merchantId,
    aud: [config.host],
    aud_fingerprints: config.aud,
    ksk_pin: config.ksk,
    usr: config.username,
  };
  const key = KEYUTIL.getKey(privateKeyPem);
  if (!(key instanceof RSAKey)) {
    throw new Error('dev-token/private_key.pem is not an RSA key; RS512 needs one.');
  }
  const jwt = KJUR.jws.JWS.sign('RS512', JSON.stringify(header), JSON.stringify(payload), key);
  return { jwt, exp };
}

/**
 * The SDK's token provider for Method C. Returns the cached token while it has
 * more than a minute left, otherwise signs a new one. Throws if the portal
 * files were not bundled into this build.
 */
export async function signedJwt(): Promise<string> {
  if (!file.configured) {
    throw new Error(file.reason);
  }
  const now = Math.floor(Date.now() / 1000);
  if (!cached || now >= cached.exp - EXPIRY_SKEW_SECONDS) {
    cached = sign(file.config, file.privateKeyPem);
    console.log(`devToken.signedJwt → signed (${cached.jwt.slice(0, 12)}…)`);
  }
  return cached.jwt;
}

/** Drops the cached token, so the next request signs a fresh one. */
export function clear(): void {
  cached = null;
}
