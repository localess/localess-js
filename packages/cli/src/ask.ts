import process from 'node:process';

import { confirm } from '@inquirer/prompts';

import { verbose } from './verbose';

/**
 * Asks a yes or no question in the terminal, no by default. `undefined` without one, as in a pipeline: a prompt would wait
 * for ever on an open pipe, and take whatever comes through one as the answer.
 */
export async function ask(message: string): Promise<boolean | undefined> {
  if (!process.stdin.isTTY) {
    verbose('confirmation: nobody to ask, the input is not a terminal');
    return undefined;
  }
  const answer = await confirm({ message, default: false });
  verbose(`confirmation: ${answer ? 'yes' : 'no'}`);
  return answer;
}
