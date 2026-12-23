// The access token for API calls, provided by whichever login is active (Auth0, or the e2e test login).

/** The login is missing or expired: the user must log in again. */
export class AuthRequiredError extends Error {}

let getToken: (() => Promise<string>) | undefined;

/** Registers how to get a fresh access token; called by the active auth provider. */
export function setTokenGetter(getter: (() => Promise<string>) | undefined): void {
  getToken = getter;
}

/** Returns a valid access token, or throws AuthRequiredError when nobody is logged in. */
export async function accessToken(): Promise<string> {
  if (getToken === undefined) throw new AuthRequiredError('Not logged in');
  try {
    return await getToken();
  } catch (error: unknown) {
    throw new AuthRequiredError(error instanceof Error ? error.message : 'Login required');
  }
}
