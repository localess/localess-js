import {provideServerRendering, withRoutes} from '@angular/ssr';
import {ApplicationConfig, mergeApplicationConfig} from '@angular/core';
import { provideLocalessClient } from '@localess/angular';
import {appConfig} from './app.config';
import {serverRoutes} from './app.routes.server';

/** Only the build loads this file, so the token of `provideLocalessClient()` never reaches the browser. */
const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    provideLocalessClient({
      token: process.env['LOCALESS_API_TOKEN'] || 'prv_E2ePreviewToken00000000000000000000000', // The mock's. Replace it for your token
    }),
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
