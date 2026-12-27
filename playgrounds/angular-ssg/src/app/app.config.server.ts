import {provideServerRendering, withRoutes} from '@angular/ssr';
import {ApplicationConfig, mergeApplicationConfig} from '@angular/core';
import { provideLocalessClient } from '@localess/angular';
import {appConfig} from './app.config';
import {serverRoutes} from './app.routes.server';

// A build of its own for the site editors open in the Visual Editor: with LOCALESS_PREVIEW=true it prerenders drafts.
const preview = process.env['LOCALESS_PREVIEW'] === 'true';

/** Only the build loads this file, so the token of `provideLocalessClient()` never reaches the browser. */
const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    provideLocalessClient({
      token: process.env['LOCALESS_API_TOKEN'] || 'prv_E2ePreviewToken00000000000000000000000', // The mock's. Drafts need a Preview token
      version: preview ? 'draft' : undefined,
      cacheTTL: preview ? false : 300, // No cache in preview, so with `npm start` a reload shows what was just saved.
    }),
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
