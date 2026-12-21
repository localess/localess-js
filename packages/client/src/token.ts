/** The type of a Localess API token, as its prefix names it: `pub_`, `prv_` or `mgt_`. */
export type LocalessTokenType = 'public' | 'preview' | 'management';

/** Where a client runs: on a server (SSR, a build, a script) or in a browser. */
export type LocalessRuntime = 'server' | 'browser';

/** What {@link localessTokenProblem} checks a token against. */
export type LocalessTokenCheckOptions = {
  /** Where the client that sends the token runs. */
  runtime: LocalessRuntime;
  /** The client's content version: `'draft'` needs a Preview token. */
  version?: 'draft';
  /**
   * Lets a Preview token run in the browser, with the warning {@link localessTokenWarning} returns. Every visitor can read the token
   * and use it to read every draft of the space: set it only on a deployment that is not public, such as one behind a login.
   */
  dangerouslyAllowPreviewTokenInBrowser?: boolean;
};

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
 * Why `token` cannot be sent by a client running in `runtime`, or `undefined` when it can. A Public token works anywhere; a Preview
 * token on a server only, as every visitor of a page can read what its browser code holds; a Management token, or a value without a
 * Localess 5 prefix, nowhere. `version: 'draft'` needs a Preview token. `localessClient()` throws this problem when it is created.
 *
 * @param token the token's value
 * @param options where the client runs, and its content version
 */
export function localessTokenProblem(token: string, options: LocalessTokenCheckOptions): string | undefined {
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
      'A website needs a Public token (`pub_…`) or, on a server, a Preview token (`prv_…`).'
    );
  }
  if (type === 'preview' && options.runtime === 'browser' && !options.dangerouslyAllowPreviewTokenInBrowser) {
    return (
      'A Preview token (`prv_…`) reads drafts, so it must stay on the server: every visitor can read what browser code holds. ' +
      'In code that runs in the browser, use a Public token (`pub_…`). Only for a deployment that is not public, ' +
      '`dangerouslyAllowPreviewTokenInBrowser: true` allows it, with a warning.'
    );
  }
  if (type === 'public' && options.version === 'draft') {
    return "`version: 'draft'` needs a Preview token (`prv_…`): a Public token (`pub_…`) reads published content only.";
  }
  return undefined;
}

/**
 * The warning for a Preview token that `dangerouslyAllowPreviewTokenInBrowser` lets run in the browser, or `undefined` for any other
 * token, runtime or setting. `localessClient()` logs it once with `console.warn`; a build that puts the token in a bundle prints it too.
 *
 * @param token the token's value
 * @param options where the client runs, and whether a Preview token is allowed there
 */
export function localessTokenWarning(token: string, options: LocalessTokenCheckOptions): string | undefined {
  if (localessTokenType(token) !== 'preview' || options.runtime !== 'browser' || !options.dangerouslyAllowPreviewTokenInBrowser) {
    return undefined;
  }
  return (
    'A Preview token (`prv_…`) is in browser code, as `dangerouslyAllowPreviewTokenInBrowser` allows. Every visitor can read it from ' +
    'the page and use it to read every draft of the space: it is not designed for this. Use it only on a deployment that is not ' +
    'public, such as one behind a login or a VPN, never on a public site.'
  );
}
