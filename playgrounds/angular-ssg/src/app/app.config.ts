import { provideHttpClient, withFetch } from '@angular/common/http';
import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding, withNavigationErrorHandler } from '@angular/router';
import { provideClientHydration, withHttpTransferCacheOptions } from '@angular/platform-browser';
import { provideLocaless, provideLocalessClient, withLocalessComponents } from '@localess/angular';
import { routes } from './app.routes';
import { PageComponent } from './shared/components/localess/page/page.component';
import { loadFailedNavigationInFull } from './shared/utils/navigation';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withComponentInputBinding(), withNavigationErrorHandler(loadFailedNavigationInFull)),
    provideClientHydration(
      withHttpTransferCacheOptions({
        filter: req => !req.url.startsWith('http://127.0.0.1:4400'),
      })
    ),
    provideHttpClient(withFetch()),
    provideLocaless(
      {
        origin: 'http://127.0.0.1:4400', // The mock Localess API (npm run e2e:mock at the repo root). Replace it for your origin
        spaceId: 'e2e-space', // Replace it for your spaceId
        debug: true,
        enableSync: true,
      },
      withLocalessComponents(
        {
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
        },
        false // a block whose schema has no component renders nothing, instead of a message naming the schema
      )
    ),
    // The browser fetches too, on client-side navigation, so visitors can read this token.
    provideLocalessClient({
      token: 'pub_E2ePublicToken000000000000000000000000', // Replace it for your Public token
    }),
  ],
};
