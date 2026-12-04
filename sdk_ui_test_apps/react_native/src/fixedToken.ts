/**
 * A valid JWT signed with the required claims, returned as-is by
 * `onTokenRequest`. Nothing refreshes it.
 */
let jwt: string | null = null;

export const setFixedToken = (value: string): void => {
  jwt = value.trim();
};

export async function fixedToken(): Promise<string> {
  if (!jwt) throw new Error('No fixed token set');
  return jwt;
}
