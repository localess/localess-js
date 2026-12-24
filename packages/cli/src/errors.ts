import { inspect } from 'node:util';

import { LocalessApiError } from './models';
import { verbose } from './verbose';

/** What went wrong, in one line. */
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const { code, path } = error as NodeJS.ErrnoException;
  if (code === 'ENOENT' && path) return `File not found: ${path}`;
  if ((code === 'EACCES' || code === 'EPERM') && path) return `No permission for: ${path}`;
  // Node adds the CLI's own require stack below the first line.
  if (code === 'MODULE_NOT_FOUND') return error.message.split('\n')[0];
  return error.message;
}

/**
 * Prints why a command failed, in one line; the stack trace only in verbose mode. An API error prints nothing: the
 * client has explained it in its box. A prompt left without an answer is an abort, not a failure.
 */
export function reportError(summary: string, error: unknown): void {
  if (error instanceof LocalessApiError) return;
  if (error instanceof Error && error.name === 'ExitPromptError') {
    console.error(
      error.message.includes('SIGINT')
        ? 'Aborted.'
        : 'Aborted: the prompt got no answer. Run the command in a terminal, or give the answer as an option (see --help).'
    );
    return;
  }
  console.error(`${summary}: ${describeError(error)}`);
  verbose(inspect(error));
}
