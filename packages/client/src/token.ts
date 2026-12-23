/** The type of a Localess API token, as its prefix names it: `pub_`, `prv_` or `mgt_`. */
export type LocalessTokenType = 'public' | 'preview' | 'management';

const TOKEN_TYPES: Record<string, LocalessTokenType> = { pub_: 'public', prv_: 'preview', mgt_: 'management' };

/**
 * The type a Localess API token names in its prefix (`pub_` Public, `prv_` Preview, `mgt_` Management), or `undefined` for a value
 * without one, such as a token from before Localess 5.0.0. Only the prefix is read: whether the token exists, and what it may do, is
 * the API's to say.
 *
 * @param token the token's value
 */
export function localessTokenType(token: string): LocalessTokenType | undefined {
  return typeof token === 'string' ? TOKEN_TYPES[token.slice(0, 4)] : undefined;
}

/**
 * Why a client cannot be created with `token`, or `undefined` when it can. A Public and a Preview token both work, on a server and in a
 * browser, but `version: 'draft'` needs a Preview token. A Management token, or a value without a Localess 5 prefix, never works.
 * `localessClient()` throws this problem when it is created.
 *
 * @param token the token's value
 * @param options the client's content version
 */
export function localessTokenProblem(token: string, options: { version?: 'draft' } = {}): string | undefined {
  const type = localessTokenType(token);
  if (type === undefined) {
    return (
      'The token is not a Localess API token: a Public token starts with `pub_`, a Preview token with `prv_`. ' +
      'Tokens from before Localess 5.0.0 no longer work: create one in Space Settings → Tokens.'
    );
  }
  if (type === 'management') {
    return (
      'A Management token (`mgt_…`) is for the Management API and `@localess/cli`, and must stay secret. ' +
      'A website needs a Public token (`pub_…`) or a Preview token (`prv_…`).'
    );
  }
  if (type === 'public' && options.version === 'draft') {
    return (
      "`version: 'draft'` needs a Preview token (`prv_…`): a Public token (`pub_…`) reads published content only. " +
      'Use a Preview token, or leave `version` out.'
    );
  }
  return undefined;
}
