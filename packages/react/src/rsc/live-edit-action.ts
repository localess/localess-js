'use server';

import { isSyncConfigured } from '../core/client.js';
import type { LiveEdit } from '../core/models/index.js';
import { clearLiveEdit, isLiveEditable, setLiveEdit } from './live-edit-cache.js';

const EVENT_TYPES: ReadonlySet<string> = new Set(['input', 'change', 'save', 'publish', 'unpublish']);
const MAX_PATH_LENGTH = 2048;

/** An `input` or `change` event's {@link LiveEdit}, or none of it for the other events. */
export type LocalessLiveEditActionInput = Partial<LiveEdit> & {
  /** The content's top-level `id` (`Content.id`), used as the live-edit cache key. */
  id: string;
  /** The current page path, passed to `revalidatePath`. */
  path: string;
  type: 'input' | 'change' | 'save' | 'publish' | 'unpublish';
};

/**
 * Server Action shipped inside `@localess/react/rsc` — consumers never author or call
 * this directly; {@link LiveEditListener} calls it on every Visual Editor sync event.
 *
 * On `input`/`change`, stashes the edited (unsaved) data and what it points to in the
 * in-process live-edit cache. On `save`/`publish`/`unpublish`, clears it instead, since the CMS API is the
 * source of truth again. Always calls `revalidatePath` so Next.js refreshes the
 * Server Component tree, which re-renders using the cache and the server's own
 * component registry.
 *
 * A Server Action is a public endpoint, so every call is checked server-side and dropped
 * unless the server's `defineLocaless()` set `enableSync: true`, the `id` belongs to a
 * document this server rendered, and `type`, `path`, `data` and the maps are well-formed.
 */
export async function localessLiveEditAction(input: LocalessLiveEditActionInput): Promise<void> {
  if (!isSyncConfigured()) {
    console.error('[Localess] localessLiveEditAction: rejected, enableSync is not set in the server-side defineLocaless()');
    return;
  }
  if (typeof input?.id !== 'string' || typeof input.path !== 'string' || !input.id || !input.path) {
    console.error('[Localess] localessLiveEditAction: id or path is not provided');
    return;
  }
  if (!isLiveEditable(input.id) || !EVENT_TYPES.has(input.type) || !isSafePath(input.path)) {
    console.error('[Localess] localessLiveEditAction: rejected invalid id, type or path');
    return;
  }

  if (input.type === 'input' || input.type === 'change') {
    const { data, links, references, assets } = input;
    if (!isPlainObject(data) || ![links, references, assets].every(map => map === undefined || isPlainObject(map))) {
      console.error('[Localess] localessLiveEditAction: rejected, data, links, references and assets must be objects');
      return;
    }
    setLiveEdit(input.id, { data, links, references, assets });
  } else {
    clearLiveEdit(input.id);
  }

  if (process.env.NEXT_RUNTIME) {
    try {
      const { revalidatePath } = await import('next/cache.js');
      revalidatePath(input.path);
    } catch (error) {
      console.error('[Localess] localessLiveEditAction: error while revalidating path', error);
    }
  }
}

function isSafePath(path: string): boolean {
  return path.length <= MAX_PATH_LENGTH && path.startsWith('/') && !path.startsWith('//') && !path.includes('\\');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
