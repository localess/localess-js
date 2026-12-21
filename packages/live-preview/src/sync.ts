import { isIframe, isServer } from './platform.js';

const JS_SYNC_ID = 'localess-js-sync';

let syncPromise: Promise<void> | undefined;
let syncElement: HTMLElement | undefined;

export interface LoadLocalessSyncOptions {
  /**
   * Turns on the sync script's debug mode (`data-debug` on its `<script>` tag): its snackbars in
   * the preview and its console logging. Off by default, so content editors see neither.
   */
  debug?: boolean;
  /**
   * Package name of the SDK loading the script, e.g. `@localess/react`. Reported to the Visual
   * Editor with this package's version (all `@localess/*` packages are released together), so the
   * editor can show which SDK the page runs. Defaults to `@localess/live-preview`.
   */
  sdk?: string;
}

/**
 * Loads the Localess Visual Editor sync script and resolves once `window.localess`
 * is available.
 *
 * `origin` is an explicit parameter rather than read from any configuration: the
 * script is served by the Localess deployment itself (`<origin>/scripts/sync-v1.js`),
 * so it is always version-matched to the server the app is talking to. That is why
 * this package needs no config object, and why it does not depend on
 * `@localess/client`.
 *
 * No-ops outside a browser, and outside the Visual Editor iframe — sync has no
 * meaning there. Concurrent callers share one promise while its `<script>` tag is in the page: a
 * failed load rejects and removes the tag, and a tag removed by anything else (a test's cleanup, a
 * router that replaces `<head>`) is forgotten too, so the next call loads the script again.
 * @param {string} origin Fully qualified origin of the Localess deployment, with protocol.
 * @param {LoadLocalessSyncOptions} options Optional; `debug` enables the script's debug mode.
 * @return {Promise<void>} resolves when the script has loaded.
 */
export function loadLocalessSync(origin: string, options: LoadLocalessSyncOptions = {}): Promise<void> {
  if (isServer()) {
    return Promise.resolve();
  }
  if (!isIframe()) {
    console.warn('Localess Sync is loaded only in Visual Editor.');
    return Promise.resolve();
  }
  if (typeof window.localess !== 'undefined') {
    return Promise.resolve();
  }
  // Concurrent callers (e.g. React Strict Mode's double effect invocation) share this
  // single promise instead of each independently checking for a <script> tag and
  // resolving as soon as one exists — which previously resolved before the tag had
  // actually finished loading, silently no-oping any `window.localess` access that
  // followed in the same tick.
  if (syncPromise && syncElement?.isConnected) {
    return syncPromise;
  }

  const attempt: { loading?: Promise<void>; element?: HTMLElement; failed?: boolean } = {};
  attempt.loading = new Promise((resolve, reject) => {
    const fail = (element: HTMLElement, error: unknown) => {
      element.remove();
      attempt.failed = true;
      if (attempt.loading && syncPromise === attempt.loading) {
        syncPromise = undefined;
        syncElement = undefined;
      }
      reject(error);
    };

    const scriptEl = document.getElementById(JS_SYNC_ID);
    if (scriptEl) {
      attempt.element = scriptEl;
      scriptEl.addEventListener('load', () => resolve());
      scriptEl.addEventListener('error', error => fail(scriptEl, error));
      return;
    }

    const script = document.createElement('script');
    attempt.element = script;
    script.id = JS_SYNC_ID;
    script.type = 'text/javascript';
    // Stripped like @localess/client does: `https://x//scripts/…` still loads, but only through a redirect.
    script.src = `${origin.replace(/\/+$/, '')}/scripts/sync-v1.js`;
    script.async = true;
    if (options.debug) {
      script.setAttribute('data-debug', 'true');
    }
    script.setAttribute('data-sdk', `${options.sdk ?? '@localess/live-preview'}@${__LOCALESS_VERSION__}`);

    script.onerror = error => fail(script, error);
    script.onload = () => {
      if (options.debug) {
        console.info('Localess Sync Script loaded');
      }
      resolve();
    };

    document.head.appendChild(script);
  });
  if (!attempt.failed) {
    syncPromise = attempt.loading;
    syncElement = attempt.element;
  }

  return attempt.loading;
}
