import { Command } from 'commander';

import { reportError } from '../../errors';
import { clearSession, getSession } from '../../session';
import { VERBOSE_OPTION } from '../../verbose';

export const logoutCommand = new Command('logout')
  .description('Log out: clear the saved credentials')
  .option(...VERBOSE_OPTION)
  .action(async () => {
    const session = await getSession();

    if (!session.isLoggedIn) {
      console.log('Not currently logged in.');
      return;
    }

    if (session.method === 'env') {
      console.log('You are logged in using environment variables. To log out, unset LOCALESS_TOKEN, LOCALESS_SPACE, and LOCALESS_ORIGIN.');
      return;
    }

    try {
      await clearSession();
      console.log('Successfully logged out.');
    } catch (error) {
      reportError('Failed to log out', error);
      process.exit(1);
    }
  });
