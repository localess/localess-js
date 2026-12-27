import { ChangeDetectionStrategy, Component, effect, inject, input, linkedSignal } from '@angular/core';
import type { Content, ContentData } from '@localess/model';

import { LocalessComponentDirective } from '../directives/localess-component.directive';
import { LocalessSyncService } from '../services/sync.service';
import { applyLiveEdit } from '../utils';

/**
 * Renders a full `Content` response and keeps it in sync with the Localess Visual Editor.
 *
 * Wraps the `[llComponent]` directive with a signal seeded from `document()`, and subscribes with
 * `LocalessSyncService.onDocument`, so the `input` and `change` events of this document replace the
 * rendered data, and the `links`, `references` and `assets` it was fetched with, without a full page
 * reload — no manual sync wiring needed in consumer code.
 *
 * Sync only activates when `LocalessSyncService.enabled()` is `true` (`enableSync: true` was
 * passed to `provideLocaless`, running in the browser, inside the Visual Editor iframe).
 *
 * @example
 * ```html
 * <ll-document [document]="content" />
 * ```
 */
@Component({
  selector: 'll-document',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LocalessComponentDirective],
  template: `
    @if (content().data; as data) {
      <ng-container
        [llComponent]="data"
        [links]="content().links"
        [references]="content().references"
        [assets]="content().assets"
        [locale]="content().locale" />
    } @else {
      <p><b>LocalessDocument</b> property <b>document.data</b> is not provided.</p>
    }
  `,
})
export class LocalessDocument<T extends ContentData = ContentData> {
  private readonly sync = inject(LocalessSyncService);

  readonly document = input.required<Content<T>>();

  /** The document as it is shown: the one given, with the live edits applied to it. */
  readonly content = linkedSignal(() => this.document());

  constructor() {
    // Only this document's edits apply; the page may render several documents. Re-subscribes when
    // the document changes (e.g. route reuse), and the cleanup also runs when this component is destroyed.
    effect(onCleanup => {
      onCleanup(
        this.sync.onDocument<T>(this.document().id, (_data, event) => this.content.update(content => applyLiveEdit(content, event)))
      );
    });

    effect(() => {
      if (!this.content().data) {
        console.error("LocalessDocument property 'document.data' is not provided.");
      }
    });
  }
}
