import chalk, { chalkStderr } from 'chalk';

// chalk turns colour off outside a terminal, but doesn't know NO_COLOR (https://no-color.org).
if (process.env.NO_COLOR) {
  chalk.level = 0;
  chalkStderr.level = 0;
}

/** `chalk` colours text for stdout, `chalkStderr` for stderr: each follows whether its own stream is a terminal. */
export { chalk, chalkStderr };
