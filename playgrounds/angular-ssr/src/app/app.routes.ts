import { inject, RESPONSE_INIT } from '@angular/core';
import { ResolveFn, Routes } from '@angular/router';
import { Content, LocalessApiError, LocalessContentService } from '@localess/angular';
import { draftPageFromServer } from './shared/utils/drafts';
import { SPACE_DEFAULT_LOCALE } from './shared/utils/locales';
import { resolveLocaleAndSlug } from './shared/utils/route';
import { SlugComponent } from './slug/slug.component';

const contentResolver: ResolveFn<Content | undefined> = async route => {
  const contentService = inject(LocalessContentService);
  const responseInit = inject(RESPONSE_INIT);
  const notFound = () => {
    if (responseInit) {
      responseInit.status = 404;
    }
    return undefined;
  };
  const { locale, slug } = resolveLocaleAndSlug(route.url.map(segment => segment.path));
  if (!locale) {
    return notFound();
  }
  try {
    return await contentService.contentBySlug(slug, { locale, resolveLink: true, resolveReference: true, resolveAsset: true });
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) {
      return notFound();
    }
    if (responseInit) {
      responseInit.status = 500;
      return undefined;
    }
    throw error;
  }
};

export const routes: Routes = [
  { path: '', redirectTo: SPACE_DEFAULT_LOCALE, pathMatch: 'full' },
  {
    path: '**',
    component: SlugComponent,
    canActivate: [draftPageFromServer],
    resolve: {
      content: contentResolver,
    },
  },
];
