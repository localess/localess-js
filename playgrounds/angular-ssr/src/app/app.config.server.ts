import {provideServerRendering, withRoutes} from '@angular/ssr';
import {ApplicationConfig, mergeApplicationConfig} from '@angular/core';
import { provideLocalessClient } from '@localess/angular';
import {appConfig} from './app.config';
import {serverRoutes} from './app.routes.server';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    // The deployment that editors open shows drafts. Visitors never see this token: only the server loads this file.
    ...(process.env['LOCALESS_PREVIEW'] === 'true'
      ? [
          provideLocalessClient({
            token: 'prv_E2ePreviewToken00000000000000000000000', // Replace it for your Preview token
            version: 'draft',
            cacheTTL: false, // A reload shows what was just saved.
          }),
        ]
      : []),
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
