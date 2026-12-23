import type { Content, ContentData } from '@localess/model';
import { forwardRef } from 'react';

import { FONT_BOLD, FONT_NORMAL } from '../console.js';
import { getOrigin, isSyncConfigured, isSyncDebug } from '../core/client.js';
import { LocalessComponent } from '../core/components/index.js';
import { applyLiveEdit } from '../core/utils/index.js';
import { consumeLiveEdit, markLiveEditable } from './live-edit-cache.js';
import { LiveEditListener } from './live-edit-listener.js';

export type LocalessDocumentProps<T extends ContentData = ContentData> = {
  document: Content<T>;
};

/**
 * Primary `/rsc` `LocalessDocument` — a Server Component (no `'use client'`). Renders
 * `LocalessComponent` server-side using the server's own component registry, overlaying
 * any pending Visual Editor edit found in the live-edit cache, with the links, references and
 * assets it points to when the document was fetched with them. Live sync is driven by a
 * Server Action (see {@link LiveEditListener}), not client-side re-render — no
 * client-side component registry is ever needed for this path.
 *
 * Requires a live server at request time to run its Server Action against — **not**
 * usable under Next.js `output: 'export'`. Use the root entry point's client-side
 * `LocalessDocument` (`import { LocalessDocument } from '@localess/react'`) instead there.
 *
 * @example
 * ```tsx
 * import { LocalessDocument } from '@localess/react/rsc';
 * import { client } from '@/lib/localess';
 *
 * const content = await client.getContentBySlug('home', { locale });
 * return <LocalessDocument document={content} />;
 * ```
 */
export const LocalessDocument = forwardRef<HTMLElement, LocalessDocumentProps>(({ document }, ref) => {
  if (!document.data) {
    console.error('LocalessDocument property %cdocument.data%c is not provided.', FONT_BOLD, FONT_NORMAL);
    return (
      <div>
        LocalessDocument property <b>document.data</b> is not provided.
      </div>
    );
  }

  const enableSync = isSyncConfigured();
  if (enableSync) {
    markLiveEditable(document.id);
  }
  const edit = enableSync ? consumeLiveEdit(document.id) : undefined;
  const content = edit ? applyLiveEdit(document, edit) : document;

  return (
    <>
      <LocalessComponent
        ref={ref}
        data={edit?.data ?? document.data}
        assets={content.assets}
        links={content.links}
        references={content.references}
        locale={content.locale}
      />
      <LiveEditListener id={document.id} origin={getOrigin()} enableSync={enableSync} debug={isSyncDebug()} />
    </>
  );
});
