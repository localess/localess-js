import { provideHttpClient, withFetch } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideClientHydration, withEventReplay, withHttpTransferCacheOptions } from '@angular/platform-browser';
import { withComponentInputBinding, withNavigationErrorHandler } from '@angular/router';
import { provideFileRouter } from '@analogjs/router';
import { injectResponse } from '@analogjs/router/tokens';
import { provideLocaless, provideLocalessClient, withLocalessComponents } from '@localess/angular';
import { PageComponent } from './shared/components/localess/page/page.component';
import { LOCALESS_PUBLIC_TOKEN, LOCALESS_SPACE } from './shared/utils/localess-config';
import { loadFailedNavigationInFull } from './shared/utils/navigation';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideFileRouter(
      withComponentInputBinding(),
      withNavigationErrorHandler(error => {
        const response = injectResponse();
        if (response) {
          response.statusCode = 500;
          return;
        }
        loadFailedNavigationInFull(error);
      })
    ),
    provideHttpClient(withFetch()),
    provideClientHydration(
      withEventReplay(),
      withHttpTransferCacheOptions({
        filter: req => !req.url.startsWith('http://127.0.0.1:4400'),
      })
    ),
    provideLocaless(
      {
        ...LOCALESS_SPACE,
        debug: true,
        enableSync: true,
      },
      withLocalessComponents({
        Page: PageComponent, // eager — always needed, it's the page root
        Button: () => import('./shared/components/localess/button/button.component').then(m => m.ButtonComponent), // lazy
        fieldsplain: () => import('./shared/components/localess/fields/fields.component').then(m => m.FieldsComponent),
        fieldsi18n: () => import('./shared/components/localess/fields/fields.component').then(m => m.FieldsComponent),
        card: () => import('./shared/components/localess/card/card.component').then(m => m.CardComponent),
        cardplain: () => import('./shared/components/localess/card/card.component').then(m => m.CardComponent),
        nestedpage: () => import('./shared/components/localess/level/level.component').then(m => m.LevelComponent),
        level1: () => import('./shared/components/localess/level/level.component').then(m => m.LevelComponent),
        level2: () => import('./shared/components/localess/level/level.component').then(m => m.LevelComponent),
        level3: () => import('./shared/components/localess/level/level.component').then(m => m.LevelComponent),
        level4: () => import('./shared/components/localess/level/level.component').then(m => m.LevelComponent),
        level5: () => import('./shared/components/localess/level/level.component').then(m => m.LevelComponent),
        target: () => import('./shared/components/localess/target/target.component').then(m => m.TargetComponent),
        targetref: () => import('./shared/components/localess/target/target.component').then(m => m.TargetComponent),
        edgecases: () => import('./shared/components/localess/edgecases/edgecases.component').then(m => m.EdgecasesComponent),
        'rich-text-page': () =>
          import('./shared/components/localess/rich-text-page/rich-text-page.component').then(m => m.RichTextPageComponent),
      })
    ),
    // The browser fetches too, on client-side navigation, so visitors can read this token.
    provideLocalessClient({ token: LOCALESS_PUBLIC_TOKEN }),
  ],
};
