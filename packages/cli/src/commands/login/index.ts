import { input, password } from '@inquirer/prompts';
import { Command } from 'commander';

import { CLI_COMMAND } from '../../cli-command';
import { localessCliClient } from '../../client';
import { reportError } from '../../errors';
import { LocalessApiError } from '../../models';
import { CREDENTIALS_FILE, getSession, managementTokenWarning, persistSession } from '../../session';
import { printable } from '../../utils';
import { VERBOSE_OPTION } from '../../verbose';

type LoginOptions = {
  origin?: string;
  space?: string;
  token?: string;
};

/** How to make room for other credentials, by where the current ones come from. */
const LOG_OUT_FIRST = {
  env: 'unset LOCALESS_ORIGIN, LOCALESS_SPACE and LOCALESS_TOKEN first.',
  file: `run "${CLI_COMMAND} logout" first.`,
};

export const loginCommand = new Command('login')
  .description('Log in to a Localess space and save the credentials')
  .option('-o, --origin <origin>', 'Origin of the Localess instance, e.g. https://cms.example.com')
  .option('-s, --space <space>', 'ID of the space to log in to')
  .option('-t, --token <token>', 'Management token (mgt_…) from Settings → Access Tokens')
  .option(...VERBOSE_OPTION)
  .action(async (options: LoginOptions) => {
    const session = await getSession();

    if (session.isLoggedIn) {
      const source = session.method === 'env' ? 'environment variables' : CREDENTIALS_FILE;
      console.log(`Already logged in to space ${session.space} on ${session.origin} (credentials from ${source}).`);
      const same = (given: string | undefined, used: string) =>
        given === undefined || given.replace(/\/+$/, '') === used.replace(/\/+$/, '');
      if (!same(options.origin, session.origin) || !same(options.space, session.space) || !same(options.token, session.token)) {
        console.error(`Not logged in with the given credentials: ${LOG_OUT_FIRST[session.method ?? 'file']}`);
        process.exit(1);
        return;
      }
      console.log(`To use other credentials, ${LOG_OUT_FIRST[session.method ?? 'file']}`);
      return;
    }

    const origin =
      options.origin ??
      (await input({
        message: 'Origin of the Localess instance:',
        required: true,
      }));

    const space =
      options.space ??
      (await input({
        message: 'Space ID:',
        required: true,
      }));

    const token =
      options.token ??
      (await password({
        message: 'Management token (mgt_…):',
        mask: true,
        toggleMask: false,
      }));

    const tokenWarning = managementTokenWarning(token);
    if (tokenWarning) {
      console.warn(tokenWarning);
    }

    const client = localessCliClient({
      origin,
      spaceId: space,
      token,
    });

    try {
      const spaceData = await client.getSpace();
      console.log(`Successfully logged in to space: ${printable(spaceData.name)} (${spaceData.id})`);
      await persistSession({ origin, space, token });
    } catch (error) {
      // The client's box explains an API error, but doesn't say that the login is what failed.
      if (error instanceof LocalessApiError) console.error('Login failed');
      else reportError('Login failed', error);
      process.exit(1);
    }
  });
