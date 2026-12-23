import { Component, inject, input } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { RouteMeta } from '@analogjs/router';
import { injectResponse } from '@analogjs/router/tokens';
import { Content, LocalessApiError, LocalessContentService, LocalessDocument } from '@localess/angular';
import { Page } from '../shared/models/localess';
import { draftPageFromServer } from '../shared/utils/drafts';
import { resolveLocaleAndSlug, segmentsFromUrl } from '../shared/utils/route';

const contentResolver: ResolveFn<Content | undefined> = async (_route, state) => {
  const contentService = inject(LocalessContentService);
  const response = injectResponse();
  const notFound = () => {
    if (response) {
      response.statusCode = 404;
    }
    return undefined;
  };
  const { locale, slug } = resolveLocaleAndSlug(segmentsFromUrl(state.url));
  if (!locale) {
    return notFound();
  }
  try {
    return await contentService.contentBySlug(slug, { locale, resolveLink: true, resolveReference: true, resolveAsset: true });
  } catch (error) {
    if (error instanceof LocalessApiError && error.status === 404) {
      return notFound();
    }
    throw error;
  }
};

export const routeMeta: RouteMeta = {
  canActivate: [draftPageFromServer],
  resolve: { content: contentResolver },
};

@Component({
  selector: 'app-slug',
  imports: [LocalessDocument],
  template: `
    @if (content(); as content) {
      <ll-document [document]="content" />
    }
  `,
})
export default class SlugPage {
  readonly content = input<Content<Page>>();
}
