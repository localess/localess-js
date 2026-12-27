import { join } from 'node:path';
import * as process from 'node:process';

import { CLI_COMMAND } from './cli-command';
import { describeError } from './errors';
import { DEFAULT_CONFIG_DIR, ensureGitignore, fileExists, readFile, writeFile } from './file';
import { MANAGEMENT_TOKEN_PREFIX } from './utils';
import { verbose } from './verbose';

export type SessionData = {
  token: string;
  space: string;
  origin: string;
};

export type SessionOptions = {
  token: string;
  space: string;
  origin: string;
};

export type Session =
  | {
      token: string;
      space: string;
      origin: string;
      isLoggedIn: true;
      method?: 'env' | 'file';
    }
  | {
      isLoggedIn: false;
    };

const CREDENTIALS_PATH = join(process.cwd(), DEFAULT_CONFIG_DIR, 'credentials.json');

/** The credentials file as shown to the user. */
export const CREDENTIALS_FILE = `${DEFAULT_CONFIG_DIR}/credentials.json`;

const announced = new Set<string>();

/** Prints `message` once per process, however often the session is read. */
function announce(message: string, print: (message: string) => void): void {
  if (announced.has(message)) return;
  announced.add(message);
  print(message);
}

/**
 * Why `token` will not work with the CLI, or `undefined` when it looks like a Management token. Since Localess 5.0.0 the
 * CLI talks to the Management API, which accepts Management tokens only: Public and Preview tokens are for websites, and
 * tokens created before 5.0.0 no longer exist.
 */
export function managementTokenWarning(token: string): string | undefined {
  if (token.startsWith(MANAGEMENT_TOKEN_PREFIX)) return undefined;
  return `The token does not look like a Management token (${MANAGEMENT_TOKEN_PREFIX}…). The CLI needs one: Public and Preview tokens are for websites, and tokens from before Localess 5.0.0 no longer work. Create a Management token in Settings → Access Tokens.`;
}

function warnIfNotManagementToken(token: string, source: string): void {
  const warning = managementTokenWarning(token);
  if (warning) announce(`${warning} (token from ${source})`, console.warn);
}

export async function getSession(): Promise<Session> {
  const session: Session = {
    isLoggedIn: false,
  };
  // Load session data from environment variables
  const token = process.env.LOCALESS_TOKEN;
  const space = process.env.LOCALESS_SPACE;
  const origin = process.env.LOCALESS_ORIGIN;

  // If all required data is present, mark the session as logged in
  if (token && space && origin) {
    announce(`credentials: environment variables (space ${space} on ${origin})`, verbose);
    warnIfNotManagementToken(token, 'LOCALESS_TOKEN');
    return {
      isLoggedIn: true,
      space: space,
      origin: origin,
      token: token,
      method: 'env',
    };
  }
  // If no environment variables, fall back to .localess/credentials.json
  try {
    if (!(await fileExists(CREDENTIALS_PATH))) {
      announce(
        `credentials: none (LOCALESS_ORIGIN, LOCALESS_SPACE and LOCALESS_TOKEN are not all set, and there is no ${CREDENTIALS_FILE})`,
        verbose
      );
      return session;
    }
    const parsedContent: SessionData = JSON.parse(await readFile(CREDENTIALS_PATH));
    // Return null if the parsed content is an empty object
    if (Object.keys(parsedContent).length === 0) {
      announce(`credentials: none (${CREDENTIALS_FILE} is empty: logged out)`, verbose);
      return session;
    }
    if (parsedContent.origin && parsedContent.token && parsedContent.space) {
      announce(`credentials: ${CREDENTIALS_FILE} (space ${parsedContent.space} on ${parsedContent.origin})`, verbose);
      warnIfNotManagementToken(parsedContent.token, `${CREDENTIALS_FILE}; run "${CLI_COMMAND} logout" and log in again`);
      return {
        isLoggedIn: true,
        space: parsedContent.space,
        origin: parsedContent.origin,
        token: parsedContent.token,
        method: 'file',
      };
    }
    announce(`credentials: none (${CREDENTIALS_FILE} lacks an origin, a space or a token)`, verbose);
  } catch (error) {
    announce(`credentials: none (${CREDENTIALS_FILE} can't be read: ${describeError(error)})`, verbose);
  }
  return session;
}

export async function persistSession(data: SessionOptions) {
  if (data.origin && data.token && data.space) {
    await writeFile(CREDENTIALS_PATH, JSON.stringify(data, null, 2), { mode: 0o600 });
    console.log(`Credentials saved to ${CREDENTIALS_FILE}.`);
    if (await ensureGitignore(process.cwd(), DEFAULT_CONFIG_DIR)) {
      console.log(`Added ${DEFAULT_CONFIG_DIR} to .gitignore, so the credentials are not committed.`);
    }
  } else {
    throw new Error('Cannot persist session: missing required fields.');
  }
}

/** Empties the credentials file. Throws when there is none. */
export async function clearSession() {
  if (!(await fileExists(CREDENTIALS_PATH))) throw new Error(`File not found: ${CREDENTIALS_FILE}`);
  await writeFile(CREDENTIALS_PATH, '{}', { mode: 0o600 });
}
