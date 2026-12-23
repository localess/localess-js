import { mergeApplicationConfig, ApplicationConfig } from '@angular/core';
import { provideServerRendering } from '@angular/platform-server';
import { provideLocalessClient } from '@localess/angular';

import { appConfig } from './app.config';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(),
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
