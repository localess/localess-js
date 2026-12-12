import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import * as process from 'node:process';

import { DEFAULT_CONFIG_DIR, ensureGitignore, writeFile } from './file';
import { MANAGEMENT_TOKEN_PREFIX } from './utils';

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

/**
 * Why `token` will not work with the CLI, or `undefined` when it looks like a management token. Since Localess 5.0.0 the
 * CLI talks to the Management API, which accepts management tokens only: public and preview tokens are for websites, and
 * tokens created before 5.0.0 no longer exist.
 */
export function managementTokenWarning(token: string): string | undefined {
  if (token.startsWith(MANAGEMENT_TOKEN_PREFIX)) return undefined;
  return `The token does not look like a Management token (${MANAGEMENT_TOKEN_PREFIX}…). The CLI needs one: public and preview tokens are for websites, and tokens from before Localess 5.0.0 no longer work. Create a Management token in Space Settings → Tokens.`;
}

function warnIfNotManagementToken(token: string, source: string): void {
  const warning = managementTokenWarning(token);
  if (warning) console.warn(`${warning} (token from ${source})`);
}

export async function getSession(): Promise<Session> {
  // Session creation logic here

  const session: Session = {
    isLoggedIn: false,
  };
  // Load session data from environment variables
  const token = process.env.LOCALESS_TOKEN;
  const space = process.env.LOCALESS_SPACE;
  const origin = process.env.LOCALESS_ORIGIN;

  // If all required data is present, mark the session as logged in
  if (token && space && origin) {
    console.debug(`Login in using environment variables.`);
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
    await access(CREDENTIALS_PATH);
    const content = await readFile(CREDENTIALS_PATH, 'utf8');
    const parsedContent: SessionData = JSON.parse(content);
    // Return null if the parsed content is an empty object
    if (Object.keys(parsedContent).length === 0) {
      return session;
    }
    if (parsedContent.origin && parsedContent.token && parsedContent.space) {
      console.debug(`Login in using credentials file.`);
      warnIfNotManagementToken(parsedContent.token, `${DEFAULT_CONFIG_DIR}/credentials.json; run "localess logout" and log in again`);
      return {
        isLoggedIn: true,
        space: parsedContent.space,
        origin: parsedContent.origin,
        token: parsedContent.token,
        method: 'file',
      };
    }
  } catch (e) {
    // console.error('No credentials found. Please log in using the "localess login" command.');
  }
  return session;
}

export async function persistSession(data: SessionOptions) {
  if (data.origin && data.token && data.space) {
    await writeFile(CREDENTIALS_PATH, JSON.stringify(data, null, 2), { mode: 0o600 });
    console.log('Session credentials saved to file system.');
    await ensureGitignore(process.cwd(), DEFAULT_CONFIG_DIR);
    console.log(`Added '${DEFAULT_CONFIG_DIR}' to .gitignore to prevent credentials from being committed.`);
  } else {
    throw new Error('Cannot persist session: missing required fields.');
  }
}

export async function clearSession() {
  // Write empty JSON to the file
  try {
    await access(CREDENTIALS_PATH);
    await writeFile(CREDENTIALS_PATH, '{}', { mode: 0o600 });
  } catch (error) {
    throw new Error('Failed to clear session credentials.');
  }
}
