import { type ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering, RenderMode, withRoutes } from '@angular/ssr';
import { provideLocalessClient } from '@localess/angular';

import { appConfig } from './app.config';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes([{ path: '**', renderMode: RenderMode.Server }])),
    provideLocalessClient({ token: process.env['LOCALESS_API_TOKEN']! }),
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
