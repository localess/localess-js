import { ApplicationConfig, mergeApplicationConfig } from '@angular/core';
import { provideServerRendering } from '@angular/platform-server';
import { provideLocalessClient } from '@localess/angular';

import { LOCALESS_CLIENT_OPTIONS } from '../server/localess-client';
import { appConfig } from './app.config';

/** Only the server loads this file, so the token of `provideLocalessClient()` never reaches the browser. */
const serverConfig: ApplicationConfig = {
  providers: [provideServerRendering(), provideLocalessClient(LOCALESS_CLIENT_OPTIONS)],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
