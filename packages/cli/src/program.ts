import { Command } from 'commander';

import { version } from '../package.json';
import { CLI_COMMAND } from './cli-command';
import { agentsMdCommand } from './commands/agents-md';
import { loginCommand } from './commands/login';
import { logoutCommand } from './commands/logout';
import { schemaCommand } from './commands/schema';
import { translationCommand } from './commands/translation';
import { typeCommand } from './commands/type';
import { setRunningCommand } from './platform-version';
import { setVerbose, verbose } from './verbose';
import { checkForUpdate } from './version-check';

export const program = new Command();

program.name(CLI_COMMAND).description('Command line for the Localess CMS: translations, schemas and types').version(version);

let updateCheckPromise: Promise<string | null>;

/**
 * Builds the space-separated path of the command about to run, e.g. `schema push`.
 * The root program is excluded, so a top-level command is just its own name.
 */
function commandPath(command: Command): string {
  const names: string[] = [];
  for (let current: Command | null = command; current?.parent; current = current.parent) {
    names.unshift(current.name());
  }
  return names.join(' ');
}

/** The command as it runs, for verbose output: its arguments and options, the token hidden. */
function describeCommand(command: Command): string {
  const given = Object.entries(command.opts())
    .filter(([name]) => name !== 'verbose')
    .map(([name, value]) => `${name}=${name === 'token' ? '***' : value}`);
  return [CLI_COMMAND, commandPath(command), ...command.args, ...(given.length > 0 ? [`(${given.join(', ')})`] : [])].join(' ');
}

program.hook('preAction', (_thisCommand, actionCommand) => {
  setVerbose(actionCommand.opts().verbose === true);
  verbose(`CLI ${version}: ${describeCommand(actionCommand)}`);
  setRunningCommand(commandPath(actionCommand));
  updateCheckPromise = checkForUpdate(version);
});

program.hook('postAction', async () => {
  const message = await updateCheckPromise;
  // To stderr: stdout holds the command's result, which `--format json` promises to be JSON.
  if (message) console.error(message);
});

program.addCommand(loginCommand);
program.addCommand(logoutCommand);
program.addCommand(schemaCommand);
program.addCommand(translationCommand);
program.addCommand(typeCommand);
program.addCommand(agentsMdCommand);
