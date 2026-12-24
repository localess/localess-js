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

/** What {@link localessTokenProblem} checks a token against. */
type TokenCheckOptions = {
  /** The client's content version: `'draft'` needs a Preview token. */
  version?: 'draft';
  /** Whether the client runs in a browser. By default, whether this code does; a build script says `true` for a token it bundles. */
  browser?: boolean;
  /** Accepts a Preview token in a browser, as the option of `localessClient()` with this name does. */
  dangerouslyAllowPreviewTokenInBrowser?: boolean;
};

/**
 * Why a client cannot be created with `token`, or `undefined` when it can. A Public token works anywhere, and a Preview token on a server
 * only: every visitor can read what browser code holds, and read every draft with it. `version: 'draft'` needs a Preview token. A
 * Management token, or a value without a Localess 5 prefix, never works. `localessClient()` throws this problem when it is created.
 *
 * @param token the token's value
 * @param options the client's content version, and where it runs
 */
export function localessTokenProblem(token: string, options: TokenCheckOptions = {}): string | undefined {
  const type = localessTokenType(token);
  if (type === undefined) {
    return (
      'The token is not a Localess API token: a Public token starts with `pub_`, a Preview token with `prv_`. ' +
      'Tokens from before Localess 5.0.0 no longer work: create one in Settings → Access Tokens.'
    );
  }
  if (type === 'management') {
    return (
      'A Management token (`mgt_…`) is for the Management API and `@localess/cli`, and must stay secret. ' +
      'A website needs a Public token (`pub_…`) or, on a server, a Preview token (`prv_…`).'
    );
  }
  const browser = options.browser ?? typeof window !== 'undefined';
  if (type === 'preview' && browser && !options.dangerouslyAllowPreviewTokenInBrowser) {
    return (
      "A Preview token (`prv_…`) can't be used in the browser: every visitor could read all drafts with it. " +
      'With server rendering or prerendering, create the client in a file only the server loads. ' +
      'Use a Public token (`pub_…`), from Settings → Access Tokens, in a browser-only app. ' +
      'If only editors can open this site, set `dangerouslyAllowPreviewTokenInBrowser: true`.'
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
