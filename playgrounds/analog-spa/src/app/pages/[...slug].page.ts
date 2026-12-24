import { Component, inject, input } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { RouteMeta } from '@analogjs/router';
import { Content, LocalessApiError, LocalessContentService, LocalessDocument } from '@localess/angular';
import { Page } from '../shared/models/localess';
import { resolveLocaleAndSlug, segmentsFromUrl } from '../shared/utils/route';

/** What a URL shows. No server answers for the browser, so the app itself tells a missing page from Localess being down. */
type PageState = { kind: 'content'; content: Content<Page> } | { kind: 'not-found' } | { kind: 'error' };

const pageResolver: ResolveFn<PageState> = async (_route, state) => {
  const contentService = inject(LocalessContentService);
  const { locale, slug } = resolveLocaleAndSlug(segmentsFromUrl(state.url));
  if (!locale) return { kind: 'not-found' }; // Every page is under a locale.
  try {
    const content = await contentService.contentBySlug<Page>(slug, { locale, resolveLink: true, resolveReference: true, resolveAsset: true });
    return { kind: 'content', content };
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) return { kind: 'not-found' };
    // Anything else means Localess could not serve the page right now; the client has logged the failure.
    return { kind: 'error' };
  }
};

export const routeMeta: RouteMeta = {
  resolve: { page: pageResolver },
};

@Component({
  selector: 'app-slug',
  imports: [LocalessDocument],
  template: `
    @let state = page();
    @switch (state.kind) {
      @case ('content') {
        <ll-document [document]="state.content" />
      }
      @case ('not-found') {
        <section data-e2e="not-found" class="text-center">
          <h1>404</h1>
          <p>There is no page here.</p>
        </section>
      }
      @case ('error') {
        <section data-e2e="error" role="alert" class="text-center">
          <h1>Error</h1>
          <p>The content could not be loaded. Try again later.</p>
        </section>
      }
    }
  `,
})
export default class SlugPage {
  readonly page = input.required<PageState>();
}
