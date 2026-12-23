import type { ApplicationConfig } from '@angular/core';
import { provideClientHydration } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideLocaless, withLocalessComponents } from '@localess/angular';

import { routes } from './app.routes';
import { PageComponent } from './localess/page.component';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes, withComponentInputBinding()),
    provideClientHydration(),
    provideLocaless({ origin: LOCALESS_ORIGIN, spaceId: LOCALESS_SPACE_ID }, withLocalessComponents({ Page: PageComponent })),
  ],
};
