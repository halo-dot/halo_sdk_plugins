/**
 * Signs the SDK's JWT on the device from dev-token/config.json (see the README),
 * for debug builds only. We recommend your backend signs the JWT, so the app
 * never holds the private key.
 */
import { KEYUTIL, KJUR } from 'jsrsasign';

import bundled from '../build/config/dev-token.json';

interface DevTokenConfig {
  PRIVATE_KEY_PEM: string;
  issuer: string;
  username: string;
  merchantId: string;
  host: string;
  aud: string;
  ksk: string;
}

const config = bundled as Partial<DevTokenConfig>;

export const isConfigured = (): boolean => Boolean(config.issuer && config.PRIVATE_KEY_PEM);

export async function signedJwt(): Promise<string> {
  const c = config as DevTokenConfig;
  const iat = Math.floor(Date.now() / 1000);
  const payload = {
    iat,
    exp: iat + 15 * 60,
    iss: c.issuer,
    sub: c.merchantId,
    aud: [c.host],
    aud_fingerprints: c.aud,
    ksk_pin: c.ksk,
    usr: c.username,
  };
  return KJUR.jws.JWS.sign(
    'RS512',
    JSON.stringify({ alg: 'RS512', typ: 'JWT' }),
    JSON.stringify(payload),
    KEYUTIL.getKey(c.PRIVATE_KEY_PEM) as never,
  );
}
