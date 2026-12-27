import { inject } from '@angular/core';
import { ResolveFn, Routes } from '@angular/router';
import { Content, LocalessApiError, LocalessContentService } from '@localess/angular';
import { Page } from './shared/models/localess';
import { SPACE_DEFAULT_LOCALE } from './shared/utils/locales';
import { resolveLocaleAndSlug } from './shared/utils/route';
import { SlugComponent } from './slug/slug.component';

/** What a URL shows. No server answers for the browser, so the app itself tells a missing page from Localess being down. */
export type PageState = { kind: 'content'; content: Content<Page> } | { kind: 'not-found'; message: string } | { kind: 'error' };

const pageResolver: ResolveFn<PageState> = async route => {
  const contentService = inject(LocalessContentService);
  const { locale, slug } = resolveLocaleAndSlug(route.url.map(segment => segment.path));
  if (!locale) {
    return { kind: 'not-found', message: `No page at "/${slug}": every page is under a locale.` };
  }
  try {
    const content = await contentService.contentBySlug<Page>(slug, {
      locale,
      resolveLink: true,
      resolveReference: true,
      resolveAsset: true,
    });
    return { kind: 'content', content };
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) {
      return { kind: 'not-found', message: `Content not found for slug "${slug}".` };
    }
    // Anything else means Localess could not serve the page right now; the client has logged the failure.
    return { kind: 'error' };
  }
};

export const routes: Routes = [
  { path: '', redirectTo: SPACE_DEFAULT_LOCALE, pathMatch: 'full' },
  { path: '**', component: SlugComponent, resolve: { page: pageResolver } },
];
