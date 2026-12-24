import { Location } from '@angular/common';
import { APP_ID, inject, Injectable, Injector, StateKey, untracked } from '@angular/core';
import { Router } from '@angular/router';

import { LocalessApiError, LocalessNetworkError } from '../models';

const HINT = 'Without a client of its own, the browser reads what the server fetched from the page itself.';

interface PageState {
  status: number;
  statusText: string;
  values: Record<string, unknown>;
}

/**
 * What the server fetched for the page the browser shows or navigates to, read from the `TransferState` in that page's
 * own HTML. It lets the browser navigate without a token: the page comes from the site, rendered on request or prerendered.
 *
 * Each navigation requests its page once, however many values are read from it.
 */
@Injectable()
export class LocalessPageState {
  private readonly injector = inject(Injector);
  private readonly location = inject(Location);
  private readonly stateScript = new RegExp(`<script\\b[^>]*\\bid=["']?${inject(APP_ID)}-state\\b[^>]*>([^<]*)</script>`);
  private page?: { id: string; state: Promise<PageState> };

  async read<T>(key: StateKey<T>, signal?: AbortSignal): Promise<T> {
    const { id, url } = untracked(() => this.currentPage());
    const { status, statusText, values } = await this.load(id, url);
    if (signal?.aborted) throw new LocalessNetworkError(location.origin, url, HINT, signal.reason, 1, true);
    if (Object.hasOwn(values, key)) return structuredClone(values[key]) as T;
    if (status >= 400) throw new LocalessApiError(status, statusText, url, undefined, HINT);
    throw new Error(
      `[Localess] ${url} does not hold ${key.replace(/^ll:/, '')}. ${HINT} So the server has to make the same call, with the same ` +
        'parameters, while it renders that page, as in a route resolver. Anything else, such as search results, comes from an endpoint of ' +
        'your own. Only an app without server rendering or prerendering adds `provideLocalessClient({ token })` to the providers ' +
        'of `app.config.ts`, with a Public token (`pub_…`): visitors can read it.'
    );
  }

  private currentPage(): { id: string; url: string } {
    const router = this.injector.get(Router);
    const navigation = router.currentNavigation();
    const target = navigation && (navigation.finalUrl ?? navigation.extractedUrl);
    const url = this.location.prepareExternalUrl(target ? router.serializeUrl(target) : this.location.path()).split('#')[0] || '/';
    return { id: `${(navigation ?? router.lastSuccessfulNavigation())?.id} ${url}`, url };
  }

  private load(id: string, url: string): Promise<PageState> {
    if (this.page?.id === id) return this.page.state;
    const page = { id, state: this.request(url) };
    this.page = page;
    const forget = () => {
      if (this.page === page) this.page = undefined;
    };
    page.state.then(({ status }) => status >= 500 && forget(), forget);
    return page.state;
  }

  private async request(url: string): Promise<PageState> {
    try {
      const response = await fetch(url, { headers: { accept: 'text/html' } });
      const json = this.stateScript.exec(await response.text())?.[1];
      return { status: response.status, statusText: response.statusText, values: json ? JSON.parse(json) : {} };
    } catch (error) {
      throw new LocalessNetworkError(location.origin, url, HINT, error);
    }
  }
}
