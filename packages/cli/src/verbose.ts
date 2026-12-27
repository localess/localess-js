import { chalkStderr } from './color';

/** The `-v, --verbose` option, the same on every command: `.option(...VERBOSE_OPTION)`. */
export const VERBOSE_OPTION = ['-v, --verbose', 'Print every connection and file action (to stderr)'] as const;

let enabled = false;

/** Switches verbose output on or off for the process. `program.ts` does it before the command runs. */
export function setVerbose(value: boolean): void {
  enabled = value;
}

/**
 * Prints a line in verbose mode only. It goes to stderr, so stdout holds nothing but the command's result.
 * Never pass a token or a translation's text: names and counts only.
 */
export function verbose(message: string): void {
  if (enabled) console.error(chalkStderr.dim(`[verbose] ${message}`));
}
