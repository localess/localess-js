import { OpenAPIObject } from 'openapi3-ts/oas30';

import { version } from '../package.json';
import type { SchemaExport, SchemaPushRequest, SchemaPushResponse, Space, TranslationActionResponse, Translations } from './models';
import { LocalessApiError } from './models';
import { BRIGHT, FG_BLUE, FG_RED, MANAGEMENT_TOKEN_PREFIX, RESET } from './utils';

export type LocalessCliClientOptions = {
  /**
   * Origin of the Localess instance, e.g. `https://cms.example.com`.
   */
  origin: string;
  /**
   * Space ID.
   */
  spaceId: string;
  /**
   * Management token (`mgt_…`), sent as `Authorization: Bearer` to the Management API.
   */
  token: string;
  /**
   * Print debug output. The token is never printed.
   */
  debug?: boolean;
  /**
   * Number of times to retry failed fetch requests (network errors or 5xx). Default: 3
   */
  retryCount?: number;
  /**
   * Delay in ms between retries. Default: 500ms
   */
  retryDelay?: number;
};

/** Path of the Management API on a Localess instance (platform 5.0.0 and later). */
export const MANAGEMENT_API_PATH = '/api/management/v1';

const LOG_GROUP = `${FG_BLUE}[Localess:Client]${RESET}`;

/**
 * Whether a failed response is worth retrying: any 5xx, except a 503 that says when to come back (`Retry-After`), such as a
 * space being imported, which lasts minutes rather than the retry delay.
 */
function isRetryable(response: Response): boolean {
  if (response.status < 500) return false;
  return !(response.status === 503 && response.headers?.get('retry-after'));
}

async function fetchWithRetry(
  url: string,
  options: RequestInit,
  retryCount: number = 3,
  retryDelay: number = 500,
  debug?: boolean
): Promise<Response> {
  let attempt = 0;
  let lastError: any;
  while (attempt <= retryCount) {
    try {
      const response = await fetch(url, options);
      if (!response.ok && isRetryable(response)) {
        if (debug) {
          console.log(LOG_GROUP, `fetchWithRetry: HTTP ${response.status} on attempt ${attempt + 1}`);
        }
        lastError = new Error(`HTTP ${response.status}`);
      } else {
        return response;
      }
    } catch (err) {
      if (debug) {
        console.log(LOG_GROUP, `fetchWithRetry: network error on attempt ${attempt + 1}`, err);
      }
      lastError = err;
    }
    attempt++;
    if (attempt <= retryCount) {
      await new Promise(res => setTimeout(res, retryDelay));
    }
  }
  throw lastError;
}

function tokensSettingsUrl(origin: string, spaceId: string): string {
  return `${origin}/features/spaces/${spaceId}/settings/tokens`;
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === 'object' && typeof (body as Record<string, unknown>).message === 'string') {
    return (body as Record<string, unknown>).message as string;
  }
  return undefined;
}

function extractErrorCode(body: unknown): string | undefined {
  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;
    if (typeof record.status === 'string') return record.status;
    if (typeof record.code === 'string') return record.code;
  }
  return undefined;
}

function hintForStatus(status: number, body: unknown, tokensUrl: string): string {
  const message = extractErrorMessage(body);
  switch (status) {
    case 401:
      return `Missing or invalid API token. The CLI needs a Management token (${MANAGEMENT_TOKEN_PREFIX}…), created in Space Settings → Tokens and shown only once; public and preview tokens are for websites. Check that the credentials configured for the CLI (env vars or .localess/credentials.json) match an active Management token: ${tokensUrl}`;
    case 403:
      return `The token doesn't have access to this resource. Check the token in your Localess Space settings: ${tokensUrl}`;
    case 404:
      return message && message !== 'Not Found'
        ? `API responded with: "${message}".`
        : `Not found. Check the origin and the space ID. The Management API (${MANAGEMENT_API_PATH}) needs Localess 5.0.0 or later.`;
    case 503:
      return `${message ? `${message}. ` : ''}The space is being imported, or its import failed; try again later.`;
    default:
      return message ? `API responded with: "${message}".` : 'Unexpected response from the Localess API.';
  }
}

const BOX_WIDTH = 88;

function supportsColor(): boolean {
  return Boolean(process.stdout?.isTTY) && process.env.NO_COLOR === undefined;
}

function splitLongWord(word: string, maxLineWidth: number): string[] {
  const tokens = word.split(/(?<=[/?&])/);
  const lines: string[] = [];
  let current = '';
  for (const token of tokens) {
    if (token.length > maxLineWidth) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < token.length; i += maxLineWidth) {
        lines.push(token.slice(i, i + maxLineWidth));
      }
      continue;
    }
    if (current.length + token.length > maxLineWidth && current) {
      lines.push(current);
      current = token;
    } else {
      current += token;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

function wrapText(text: string, prefixLength: number): string[] {
  const maxLineWidth = Math.max(BOX_WIDTH - prefixLength, 1);
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (word.length > maxLineWidth) {
      if (current) {
        lines.push(current);
        current = '';
      }
      lines.push(...splitLongWord(word, maxLineWidth));
      continue;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxLineWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.length > 0 ? lines : [''];
}

function renderErrorBox(title: string, rows: [label: string, value: string][]): string {
  const color = supportsColor();
  const colorize = (s: string) => (color ? `${FG_RED}${s}${RESET}` : s);
  const boldColorize = (s: string) => (color ? `${BRIGHT}${FG_RED}${s}${RESET}` : s);

  const labelWidth = Math.max(...rows.map(([label]) => label.length));
  const contentLines: string[] = [];
  for (const [label, value] of rows) {
    const prefix = `${label.padEnd(labelWidth)} : `;
    const wrapped = wrapText(value, prefix.length);
    contentLines.push(`${prefix}${wrapped[0]}`);
    for (const line of wrapped.slice(1)) {
      contentLines.push(' '.repeat(prefix.length) + line);
    }
  }

  const pad = (s: string) => s + ' '.repeat(Math.max(BOX_WIDTH - s.length, 0));
  const horizontal = '─'.repeat(BOX_WIDTH + 2);
  const left = colorize('│');
  const right = colorize('│');

  const lines = [
    colorize(`┌${horizontal}┐`),
    `${left} ${boldColorize(pad(title))} ${right}`,
    colorize(`├${horizontal}┤`),
    ...contentLines.map(line => `${left} ${pad(line)} ${right}`),
    colorize(`└${horizontal}┘`),
  ];

  return lines.join('\n');
}

async function parseJsonOrThrow<T>(response: Response, url: string, methodLabel: string, tokensUrl: string, silent = false): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => undefined);
    const hint = hintForStatus(response.status, body, tokensUrl);
    const bodyCode = extractErrorCode(body);
    if (!silent) {
      console.error(
        renderErrorBox(`Localess API Error — ${methodLabel}`, [
          ['Status', `${response.status} ${response.statusText}`],
          ...(bodyCode ? ([['Code', bodyCode]] as [string, string][]) : []),
          ['URL', url],
          ['Hint', hint],
        ])
      );
    }
    throw new LocalessApiError(response.status, response.statusText, url, body, hint);
  }
  return response.json();
}

/**
 * Normalize a `GET /schemas` response into `SchemaExport[]`. Newer backends return the array
 * directly; older backends return `Record<schemaId, Schema>` with raw Firestore timestamps —
 * fold the map key into `id` and drop the timestamps, so a new CLI works against both.
 */
export function normalizeSchemasResponse(data: unknown): SchemaExport[] {
  if (Array.isArray(data)) {
    return data as SchemaExport[];
  }
  return Object.entries(data as Record<string, Record<string, unknown>>).map(([id, schema]) => {
    const { createdAt, updatedAt, ...rest } = schema;
    void createdAt;
    void updatedAt;
    return { id, ...rest } as SchemaExport;
  });
}

/**
 * Client for the Localess Management API (`/api/management/v1`), authenticated with a management token in
 * `Authorization: Bearer`. The token never goes in a URL, and debug output never prints it.
 */
export function localessCliClient(options: LocalessCliClientOptions) {
  if (options.debug) {
    console.log(LOG_GROUP, 'Client Options : ', { ...options, token: '***' });
  }
  const normalizedOrigin = options.origin.replace(/\/+$/, '');
  const baseUrl = `${normalizedOrigin}${MANAGEMENT_API_PATH}/spaces/${encodeURIComponent(options.spaceId)}`;
  const tokensUrl = tokensSettingsUrl(normalizedOrigin, options.spaceId);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Bearer ${options.token}`,
    'X-Localess-Agent': 'Localess-CLI-Client',
    'X-Localess-Agent-Version': version,
  };

  async function call<T>(
    methodLabel: string,
    path: string,
    init: { method?: 'GET' | 'POST'; body?: unknown; silent?: boolean } = {}
  ): Promise<T> {
    const url = `${baseUrl}${path}`;
    if (options.debug) {
      console.log(LOG_GROUP, `${methodLabel} ${init.method ?? 'GET'} ${url}`);
    }
    const response = await fetchWithRetry(
      url,
      {
        method: init.method ?? 'GET',
        headers,
        redirect: 'follow',
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      },
      options.retryCount,
      options.retryDelay,
      options.debug
    );
    if (options.debug) {
      console.log(LOG_GROUP, `${methodLabel} status : `, response.status);
    }
    return parseJsonOrThrow<T>(response, url, methodLabel, tokensUrl, init.silent);
  }

  /**
   * The space's metadata, locales included.
   * @param params.silent throw without printing the error box, for optional checks
   */
  function getSpace(params: { silent?: boolean } = {}): Promise<Space> {
    return call<Space>('getSpace', '', { silent: params.silent });
  }

  async function getSchemas(): Promise<SchemaExport[]> {
    return normalizeSchemasResponse(await call<unknown>('getSchemas', '/schemas'));
  }

  function getOpenApi(): Promise<OpenAPIObject> {
    return call<OpenAPIObject>('getOpenApi', '/open-api');
  }

  /** Every translation key of the space, in byte order — keys with no value in any locale included. */
  function getTranslationKeys(): Promise<string[]> {
    return call<string[]>('getTranslationKeys', '/translations/keys');
  }

  /**
   * The values stored for one locale, without fallback filling — keys the locale has no value
   * for are absent. What `pull` saves, `diff` compares against and `push` plans from.
   */
  function getTranslationValues(locale: string): Promise<Translations> {
    return call<Translations>('getTranslationValues', `/translations/${encodeURIComponent(locale)}`);
  }

  /** Creates keys the space doesn't have, with this locale's value; existing keys come back in `skipped`. */
  function createTranslationKeys(locale: string, values: Translations): Promise<TranslationActionResponse> {
    return postTranslations('createTranslationKeys', `/translations/${encodeURIComponent(locale)}/create`, { values });
  }

  /** Sets this locale's value of existing keys; unknown keys and equal values come back in `skipped`. */
  function updateTranslationValues(locale: string, values: Translations): Promise<TranslationActionResponse> {
    return postTranslations('updateTranslationValues', `/translations/${encodeURIComponent(locale)}/update`, { values });
  }

  /** Deletes whole keys, in every locale; unknown keys come back in `skipped`. */
  function deleteTranslationKeys(keys: string[]): Promise<TranslationActionResponse> {
    return postTranslations('deleteTranslationKeys', '/translations/delete', { keys });
  }

  function postTranslations(
    label: string,
    path: string,
    body: { values: Translations } | { keys: string[] }
  ): Promise<TranslationActionResponse> {
    if (options.debug) {
      const count = 'keys' in body ? body.keys.length : Object.keys(body.values).length;
      console.log(LOG_GROUP, `${label}() keys : `, count);
    }
    return call<TranslationActionResponse>(label, path, { method: 'POST', body });
  }

  function pushSchemas(schemas: SchemaExport[]): Promise<SchemaPushResponse> {
    if (options.debug) {
      console.log(LOG_GROUP, 'pushSchemas() schemas : ', schemas.length);
    }
    const body: SchemaPushRequest = { schemas };
    return call<SchemaPushResponse>('pushSchemas', '/schemas', { method: 'POST', body });
  }

  return {
    getSpace,
    getSchemas,
    getOpenApi,
    getTranslationKeys,
    getTranslationValues,
    createTranslationKeys,
    updateTranslationValues,
    deleteTranslationKeys,
    pushSchemas,
  };
}

export type LocalessCliClient = ReturnType<typeof localessCliClient>;
