import { request } from '@playwright/test';

import { AppApi, IMAGE } from '../localess.mts';

/** Runs once the server answers: prints the version under test, and gives the administrator a password to sign in with. */
export default async function globalSetup(): Promise<void> {
  const context = await request.newContext();
  const api = new AppApi(context);
  console.log(`Localess ${await api.version()}, from ${IMAGE}`);
  await api.activateAdmin();
  await context.dispose();
}
