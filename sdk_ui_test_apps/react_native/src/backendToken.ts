/**
 * A JWT your backend issued, pasted in and returned as-is: what `onTokenRequest`
 * does in production, where it returns your backend's JWT. Nothing refreshes it.
 */
let jwt: string | null = null;

export const setBackendToken = (value: string): void => {
  jwt = value.trim();
};

export async function backendToken(): Promise<string> {
  if (!jwt) throw new Error('No backend token');
  return jwt;
}
