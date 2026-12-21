'use client';

import { useEffect } from 'react';

import { createSyncController, isBrowser, isIframe } from '../core/utils/index.js';

export type LiveEditListenerProps = {
  /** The content's top-level `id` (`Content.id`), forwarded to the Server Action as the cache key. */
  id: string;
  origin: string;
  enableSync: boolean;
  /** Turns on the sync script's debug mode. */
  debug?: boolean;
};

const sync = createSyncController('@localess/react');
let initialisedWith: string | undefined;

function initSync(origin: string, debug: boolean | undefined): void {
  const key = `${origin} ${debug === true}`;
  if (initialisedWith === key) return;
  initialisedWith = key;
  sync.init(origin, true, debug);
}

async function runLiveEditAction(id: string, type: 'input' | 'change' | 'save' | 'publish' | 'unpublish', data: unknown): Promise<void> {
  try {
    const { localessLiveEditAction } = await import('./live-edit-action.js');
    await localessLiveEditAction({ id, path: window.location.pathname, type, data });
  } catch (error) {
    console.error('[Localess] LiveEditListener: failed to run live edit action', error);
  }
}

/**
 * Client-only island rendered alongside `/rsc`'s `LocalessDocument`. Subscribes to
 * Visual Editor sync events and calls {@link localessLiveEditAction} (a Server Action)
 * on each one, instead of holding any client-side state or component registry.
 * Renders nothing.
 *
 * Every listener on the page shares one sync controller, which keeps each document's
 * latest edit: a listener that mounts after its document was edited, on a page reached
 * by client-side navigation, runs the action with that edit straight away.
 */
export function LiveEditListener({ id, origin, enableSync, debug }: LiveEditListenerProps) {
  useEffect(() => {
    if (!(enableSync && isBrowser() && isIframe())) return;
    initSync(origin, debug);
    const offEdits = sync.onDocument(id, (data, event) => runLiveEditAction(id, event.type, data));
    const offSaves = sync.on(['save', 'publish', 'unpublish'], event => {
      if (event.documentId === id) runLiveEditAction(id, event.type, undefined);
    });
    return () => {
      offEdits();
      offSaves();
    };
  }, [id, origin, enableSync, debug]);

  return null;
}
