/**
 * Phase 4 — minimal Go QA auth layer for the RN host.
 *
 * A deliberately tiny port of the load-bearing slice of halo_verse's
 * `auth_cubit._login` + `api_client.freshJwt`. See the investigation at
 * `.agents/tasks/phase4-auth-investigation.md` for the full contract; the
 * short version:
 *
 *   POST {AUTH_URL}/login  {username, password}  ->  200 {token:"<JWT>"}
 *
 * (`password` is the merchant's numeric PIN.) That single call mints the SDK's
 * session JWT. Everything the SDK needs beyond the token — kernel URL, kernel
 * pin, colours, currency — already lives in the generated brand.json (Phase 2),
 * so the host hands the SDK nothing but this token via `onTokenRequest`.
 *
 * Dropped as out of scope for a single-merchant test harness (all documented in
 * the investigation): the schema-driven screen engine, OTP generatecode/verify,
 * registration, the register-JWT boot call, refresh tokens (/refresh/*,
 * x-refresh-token) and host-side certificate pinning. Instead of silent refresh
 * we simply re-run /login when the JWT is near its `exp`.
 *
 * SECURITY: the session (jwt + username + pin) is held in a module-scoped
 * variable ONLY — never written to disk and never persisted. The password/PIN
 * and the full JWT are never logged (a short JWT prefix is logged for
 * debugging). Credentials are typed by the user at runtime; nothing is
 * hard-coded.
 */

// AUTH_URL is config-driven: read it straight from the Go QA flattened config
// that Phase 2 generated (build/config/go.qa.json, key AUTH_URL). Importing the
// JSON keeps the auth endpoint in lock-step with the brand the app was built
// for rather than hard-coding a second copy here. tsconfig has
// resolveJsonModule enabled and Metro bundles required JSON, so this resolves
// at both type-check and runtime. The literal below is only a last-resort
// fallback if the key is ever missing from the config.
import goQaConfig from '../build/config/go.qa.json';

// `atob` is a runtime global in both the RN Hermes engine (ships native
// atob/btoa) and Node >= 16 (the harness's engine is Node >= 22), but the
// project's tsconfig loads only the es* libs — not `dom` — so TS does not
// declare it. Declare the one function we use rather than pulling in the whole
// DOM lib or a base64 dependency. (Hermes native atob confirmed; see the Phase
// 4 investigation.)
declare function atob(data: string): string;

const AUTH_URL_FALLBACK = 'https://authserver.go.qa.haloplus.io';

/** The Go QA auth base URL — from config, falling back to the known literal. */
export const AUTH_URL: string =
  (goQaConfig as { AUTH_URL?: string }).AUTH_URL ?? AUTH_URL_FALLBACK;

/**
 * Re-login this many milliseconds BEFORE the JWT's `exp`, so a token that is
 * about to expire is refreshed before it is handed to the SDK. ~60s, matching
 * halo_verse's `_expiring` one-minute window.
 */
const EXPIRY_SKEW_MS = 60_000;

/** The in-memory session. Never persisted; cleared by {@link logout}. */
interface Session {
  jwt: string;
  username: string;
  /** The merchant's numeric PIN — a secret. Never logged, never persisted. */
  pin: string;
}

let session: Session | null = null;

/** The exact shape the /login endpoint returns (per halo_verse TokenResponse). */
interface TokenResponse {
  token?: string;
}

/**
 * base64url-decode a string to its UTF-8 text. React Native ships `atob`
 * (base64) but not base64url, so swap the URL-safe alphabet back first. Used
 * only to read the JWT payload's `exp` claim; never to validate the signature
 * (the SDK/kernel does that).
 */
function base64UrlDecode(input: string): string {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  // atob is available in the RN (Hermes) runtime.
  return atob(base64);
}

/**
 * The `exp` (seconds since epoch) from a JWT payload, or null if the token is
 * malformed / carries no readable exp. A null/unreadable exp is treated by the
 * caller as "expiring", mirroring halo_verse's conservative `_expiring`.
 */
function jwtExpMs(jwt: string): number | null {
  try {
    const payload = jwt.split('.')[1];
    if (!payload) {
      return null;
    }
    const claims = JSON.parse(base64UrlDecode(payload)) as { exp?: number };
    if (typeof claims.exp !== 'number') {
      return null;
    }
    return claims.exp * 1000;
  } catch {
    return null;
  }
}

/** True if the JWT is missing, unreadable, or within the skew of its exp. */
function isExpiring(jwt: string): boolean {
  const expMs = jwtExpMs(jwt);
  if (expMs === null) {
    return true;
  }
  return Date.now() >= expMs - EXPIRY_SKEW_MS;
}

/** A short, safe-to-log prefix of a JWT (never the whole token). */
function jwtPrefix(jwt: string): string {
  return `${jwt.slice(0, 12)}…`;
}

/**
 * Logs the merchant in against Go QA.
 *
 * `POST {AUTH_URL}/login` with `{username, password: pin}` → `{token}`. On
 * success the module-scoped session is (re)stored so {@link freshJwt} can
 * re-login on expiry. On any non-200, a network failure, or a missing token,
 * throws a clear Error whose message carries the HTTP status and any server
 * message — but NEVER the password — so the login screen can show "login
 * failed" without leaking the secret.
 *
 * Port of halo_verse `auth_cubit._login` (`api.post('/login',
 * {username, password: pin}, TokenResponse.fromJson)`).
 */
export async function login(username: string, pin: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${AUTH_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password: pin }),
    });
  } catch (networkError) {
    // A transport failure (DNS, TLS, offline). Surface it without the PIN.
    throw new Error(`login failed: network error (${String(networkError)})`);
  }

  if (!response.ok) {
    // Pull any server-provided message for context, but keep it short and never
    // echo the request body (which held the PIN).
    let detail = '';
    try {
      detail = (await response.text()).slice(0, 200);
    } catch {
      // ignore — the status alone is enough to show "login failed".
    }
    throw new Error(
      `login failed: HTTP ${response.status}${detail ? ` — ${detail}` : ''}`,
    );
  }

  let body: TokenResponse;
  try {
    body = (await response.json()) as TokenResponse;
  } catch (parseError) {
    throw new Error(`login failed: bad response (${String(parseError)})`);
  }

  if (!body.token) {
    throw new Error('login failed: no token in response');
  }

  session = { jwt: body.token, username, pin };
  // Safe debug breadcrumb — prefix only, never the full token or the PIN.
  console.log(`auth.login → session for ${username} (jwt ${jwtPrefix(body.token)})`);
}

/**
 * The SDK's token provider — what `halo.onTokenRequest(() => freshJwt())`
 * calls. Returns the cached JWT unless it is within ~60s of expiry (or
 * unreadable), in which case it re-runs {@link login} with the stored
 * credentials and returns the fresh token. Throws if not logged in.
 *
 * Minimal port of halo_verse `api_client.freshJwt` — re-login instead of the
 * production refresh-token dance (documented trade-off in the investigation).
 */
export async function freshJwt(): Promise<string> {
  if (!session) {
    throw new Error('not logged in');
  }
  if (isExpiring(session.jwt)) {
    // Re-login with the stored credentials; login() replaces `session`.
    await login(session.username, session.pin);
    if (!session) {
      // Defensive: login() throws on failure, so this should be unreachable.
      throw new Error('not logged in');
    }
  }
  return session.jwt;
}

/** Whether a session JWT is currently held. */
export function isLoggedIn(): boolean {
  return session !== null;
}

/** Clears the in-memory session (jwt + credentials). */
export function logout(): void {
  session = null;
}

// ─── Method B — provide a token directly ───────────────────────────────────
//
// The second method of supplying a token: a consumer who already has a valid
// JWT (minted from the developer portal, or by their own backend) provides it
// and the SDK uses it as-is — no login, no backend wiring.
//
// A directly-provided token is STATIC: it is returned verbatim with no refresh,
// because the host has nothing to refresh it with (no credentials, no backend).
// That is the trade-off — a JWT is short-lived (~15 min), so when it expires
// the SDK's next token request hands back the stale one and the charge fails;
// the consumer provides a fresh token. For a token that must stay fresh over a
// session, mint on demand (Method A's freshJwt, or your own `onTokenRequest`).
// Held in memory only, like the session; never persisted.

let providedJwt: string | null = null;

/** Stores a directly-provided JWT for {@link providedTokenProvider}. */
export function setProvidedJwt(jwt: string): void {
  providedJwt = jwt.trim();
  console.log(`auth.setProvidedJwt → ${jwtPrefix(providedJwt)}`);
}

/**
 * The SDK's token provider for Method B — what
 * `halo.onTokenRequest(() => providedTokenProvider())` calls. Returns the
 * provided token verbatim (no refresh — see the note above). Throws if none is
 * set.
 */
export async function providedTokenProvider(): Promise<string> {
  if (!providedJwt) {
    throw new Error('no JWT provided');
  }
  return providedJwt;
}

/** Clears the directly-provided JWT. */
export function clearProvidedJwt(): void {
  providedJwt = null;
}
