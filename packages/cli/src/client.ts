import type { SchemaExport, Space, Translations } from '@localess/model';

import { version } from '../package.json';
import { chalkStderr } from './color';
import { networkReason, request } from './http';
import type {
  SchemaDeprecation,
  SchemaLeftOut,
  SchemaPushLosses,
  SchemaPushRequest,
  SchemaPushResponse,
  TranslationActionResponse,
} from './models';
import { LocalessApiError } from './models';
import {
  COMMAND_REQUIREMENTS,
  LOCALESS_4_HINT,
  platformProblem,
  platformVersion,
  requiredCliVersion,
  updateCliHint,
} from './platform-version';
import { MANAGEMENT_TOKEN_PREFIX, pluralize, printable } from './utils';
import { verbose } from './verbose';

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

/** Of a write that was sent again. */
const WRITTEN_BEFORE =
  'Sent again: an earlier try failed. If Localess had written it all the same, what it changed is missing in the counts below.';

/**
 * Whether a failed response is worth retrying: any 5xx, except a 503 that says when to come back (`Retry-After`), such as a
 * space being imported, which lasts minutes rather than the retry delay.
 */
function isRetryable(response: Response): boolean {
  if (response.status < 500) return false;
  return !isImporting(response);
}

/** The answer to a request, `retried` when it failed first. A server error that stays is returned, as any other answer is. */
async function fetchWithRetry(
  url: string,
  options: RequestInit,
  sends: string | undefined,
  retryCount: number = 3,
  retryDelay: number = 500
): Promise<{ response: Response; retried: boolean }> {
  for (let attempt = 0; ; attempt++) {
    const last = attempt >= retryCount;
    try {
      const response = await request(url, options, sends);
      if (last || !isRetryable(response)) return { response, retried: attempt > 0 };
    } catch (error) {
      if (last) {
        throw new Error(
          `Can't reach ${new URL(url).origin}: ${networkReason(error)}. Tried ${attempt === 0 ? 'once' : `${attempt + 1} times`}; check the origin and your network.`,
          { cause: error }
        );
      }
    }
    verbose(`retry ${attempt + 1} of ${retryCount} in ${retryDelay} ms`);
    await new Promise(res => setTimeout(res, retryDelay));
  }
}

/** Why `origin` can't be one, or `undefined`. `localhost:4200` parses as a URL, with the scheme `localhost:`. */
function originProblem(origin: string): string | undefined {
  if (URL.canParse(origin) && /^https?:$/.test(new URL(origin).protocol)) return undefined;
  return `"${origin}" is not a valid origin. Use the full address, e.g. https://cms.example.com`;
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

const MAX_DETAIL_LINES = 10;

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string');
}

/**
 * The `details` of an error body as lines: what Localess explains beyond `message` — a text, the reasons a schema
 * push was refused (`errors`), the refused translation keys (`keys`), or where a request body broke the API's rules.
 * At most {@link MAX_DETAIL_LINES}, then a count of the rest.
 */
export function detailLines(body: unknown): string[] {
  if (!body || typeof body !== 'object') return [];
  const details = (body as Record<string, unknown>).details;
  let lines: string[];
  if (typeof details === 'string') {
    lines = details.trim() ? [details.trim()] : [];
  } else if (!details || typeof details !== 'object') {
    lines = [];
  } else {
    const record = details as Record<string, unknown>;
    if (Array.isArray(record.issues)) {
      lines = (record.issues as { path?: unknown; message?: unknown }[]).map(issue => {
        const path = Array.isArray(issue.path) && issue.path.length > 0 ? issue.path.join('.') : '(body)';
        return `${path}: ${typeof issue.message === 'string' ? issue.message : 'invalid'}`;
      });
    } else if (isStringArray(record.errors)) {
      lines = record.errors;
    } else if (isStringArray(record.keys)) {
      lines = [`Keys: ${record.keys.join(', ')}`];
    } else {
      lines = [JSON.stringify(details)];
    }
  }
  if (lines.length <= MAX_DETAIL_LINES) return lines;
  return [...lines.slice(0, MAX_DETAIL_LINES), `… and ${lines.length - MAX_DETAIL_LINES} more`];
}

/** A 503 that says when to come back (`Retry-After`): the space is being imported. Any other 503 is the server's or a proxy's. */
function isImporting(response: Response): boolean {
  return response.status === 503 && Boolean(response.headers?.get('retry-after'));
}

/** A push refused for what it takes off the website: more than was accepted, so it changed since the check. */
function isUnacceptedLoss(body: unknown): boolean {
  const details = (body as { details?: { losses?: unknown } } | undefined)?.details;
  return Array.isArray(details?.losses);
}

/** The endpoints of the schema commands that Localess has since 5.4.0. An older one answers `404`, as an origin without Localess does. */
const SCHEMA_CHECKS = /\/schemas\/(?:losses|left-out|deprecated)$/;

function hintForResponse(response: Response, url: string, body: unknown, tokensUrl: string): string {
  const message = extractErrorMessage(body);
  const requiredCli = requiredCliVersion(response.status, body);
  if (requiredCli) return updateCliHint(requiredCli, version);
  if (isUnacceptedLoss(body)) return 'Documents changed since they were checked. Run the command again to see what a push takes now.';
  if (isImporting(response)) return `${message ?? 'The space is being imported, or its import failed'}. Try again later.`;
  switch (response.status) {
    case 401:
      return `Missing or invalid API token. The CLI needs a Management token (${MANAGEMENT_TOKEN_PREFIX}…), created in Settings → Access Tokens and shown only once; Public and Preview tokens are for websites. Check that the credentials configured for the CLI (env vars or .localess/credentials.json) match an active Management token: ${tokensUrl}`;
    case 403:
      // Localess itself never answers a management request with it.
      return 'Something in front of Localess, such as a proxy or a firewall, refused the request. Let the machine that runs the CLI through.';
    case 404:
      // Behind a proxy that takes the version header off: with it, the command would have stopped before.
      if (!platformVersion(response) && SCHEMA_CHECKS.test(url))
        return `This needs Localess ${COMMAND_REQUIREMENTS['schema push']} or later, and the one at this origin seems to be older. Update Localess, or use an older @localess/cli.`;
      if (!platformVersion(response))
        return `There is no Management API (${MANAGEMENT_API_PATH}) at this origin: it needs Localess 5.0.0 or later. Check the origin. ${LOCALESS_4_HINT}`;
      return message && message !== 'Not Found' ? `API responded with: "${message}".` : 'Not found. Check the space ID.';
    default:
      return message ? `API responded with: "${message}".` : 'Unexpected response from the Localess API.';
  }
}

const BOX_WIDTH = 88;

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

/** A row of the box: one value, or several that each start on a line of their own under the label. */
type ErrorBoxRow = [label: string, value: string | string[]];

function renderErrorBox(title: string, rows: ErrorBoxRow[]): string {
  const colorize = chalkStderr.red;
  const boldColorize = chalkStderr.red.bold;

  const labelWidth = Math.max(...rows.map(([label]) => label.length));
  const contentLines: string[] = [];
  for (const [label, value] of rows) {
    const prefix = `${label.padEnd(labelWidth)} : `;
    const indent = ' '.repeat(prefix.length);
    const wrapped = (Array.isArray(value) ? value : [value]).flatMap(item => wrapText(printable(item), prefix.length));
    contentLines.push(`${prefix}${wrapped[0]}`);
    for (const line of wrapped.slice(1)) {
      contentLines.push(indent + line);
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
    const hint = hintForResponse(response, url, body, tokensUrl);
    const bodyCode = extractErrorCode(body);
    const details = requiredCliVersion(response.status, body) ? [] : detailLines(body);
    if (!silent) {
      console.error(
        renderErrorBox(`Localess API Error — ${methodLabel}`, [
          ['Status', `${response.status} ${response.statusText}`],
          ...(bodyCode ? ([['Code', bodyCode]] as ErrorBoxRow[]) : []),
          ...(details.length > 0 ? ([['Details', details]] as ErrorBoxRow[]) : []),
          ['URL', url],
          ['Hint', hint],
        ])
      );
    }
    throw new LocalessApiError(response.status, response.statusText, url, body, hint);
  }
  return response.json().catch((error: unknown) => {
    throw new Error(`${url} did not answer with JSON. Check that the origin is a Localess 5.0.0 (or later) instance. ${LOCALESS_4_HINT}`, {
      cause: error,
    });
  });
}

/**
 * Client for the Localess Management API (`/api/management/v1`), authenticated with a Management token in
 * `Authorization: Bearer`. The token never goes in a URL, and verbose output never prints it.
 */
export function localessCliClient(options: LocalessCliClientOptions) {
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

  let checkedVersion: string | undefined;

  /** Stops the command when the answer comes from a Localess too old for it. A command reads before it writes, so nothing is changed by then. */
  function checkPlatform(response: Response): void {
    const found = platformVersion(response);
    const problem = platformProblem(found);
    if (problem) throw new Error(problem);
    if (found && found !== checkedVersion) verbose(`version check: Localess ${found} works with CLI ${version}`);
    checkedVersion = found;
  }

  type CallInit = { method?: 'GET' | 'POST'; body?: unknown; sends?: string; silent?: boolean; writes?: boolean };

  async function call<T>(methodLabel: string, path: string, init: CallInit = {}): Promise<T> {
    const { response, url, retried } = await send(path, init);
    const answer = await parseJsonOrThrow<T>(response, url, methodLabel, tokensUrl, init.silent);
    // A proxy can fail after Localess has written: the second time there is less to do, or nothing.
    if (retried && init.writes) console.warn(WRITTEN_BEFORE);
    return answer;
  }

  async function send(path: string, init: CallInit): Promise<{ response: Response; url: string; retried: boolean }> {
    const problem = originProblem(options.origin);
    if (problem) throw new Error(problem);
    const url = `${baseUrl}${path}`;
    const { response, retried } = await fetchWithRetry(
      url,
      {
        method: init.method ?? 'GET',
        headers,
        redirect: 'follow',
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      },
      init.sends,
      options.retryCount,
      options.retryDelay
    );
    checkPlatform(response);
    return { response, url, retried };
  }

  /**
   * The space's metadata, locales included.
   * @param params.silent throw without printing the error box, for optional checks
   */
  function getSpace(params: { silent?: boolean } = {}): Promise<Space> {
    return call<Space>('getSpace', '', { silent: params.silent });
  }

  async function getSchemas(): Promise<SchemaExport[]> {
    const schemas = await call<SchemaExport[]>('getSchemas', '/schemas');
    verbose(`received ${pluralize(schemas.length, 'schema')}`);
    return schemas;
  }

  /** Every translation key of the space, in byte order — keys with no value in any locale included. */
  async function getTranslationKeys(): Promise<string[]> {
    const keys = await call<string[]>('getTranslationKeys', '/translations/keys');
    verbose(`received ${pluralize(keys.length, 'translation key')}`);
    return keys;
  }

  /**
   * The values stored for one locale, without fallback filling — keys the locale has no value
   * for are absent. What `pull` saves, `diff` compares against and `push` plans from.
   */
  async function getTranslationValues(locale: string): Promise<Translations> {
    const values = await call<Translations>('getTranslationValues', `/translations/${encodeURIComponent(locale)}`);
    verbose(`received ${pluralize(Object.keys(values).length, 'translation')} for "${locale}"`);
    return values;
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
    const count = 'keys' in body ? body.keys.length : Object.keys(body.values).length;
    return call<TranslationActionResponse>(label, path, { method: 'POST', body, sends: pluralize(count, 'key'), writes: true });
  }

  /**
   * Creates and updates `schemas`; all or nothing.
   * @param acceptedLosses what the push may take off the website (`getPushLosses`): Localess refuses it for anything else.
   * @param deleteUnused names of schemas not in `schemas` to delete (`getLeftOut`), unless something uses them by then.
   * Both are left out when there is nothing.
   */
  function pushSchemas(
    schemas: SchemaExport[],
    acceptedLosses: SchemaPushLosses[] = [],
    deleteUnused: string[] = []
  ): Promise<SchemaPushResponse> {
    const body: SchemaPushRequest = {
      schemas,
      ...(acceptedLosses.length > 0 ? { acceptedLosses } : {}),
      ...(deleteUnused.length > 0 ? { deleteUnused } : {}),
    };
    return call<SchemaPushResponse>('pushSchemas', '/schemas', {
      method: 'POST',
      body,
      sends: pluralize(schemas.length, 'schema'),
      writes: true,
    });
  }

  /** What pushing `schemas` takes out of the content Localess serves, per schema; writes nothing. */
  function getPushLosses(schemas: SchemaExport[]): Promise<SchemaPushLosses[]> {
    const body: SchemaPushRequest = { schemas };
    return call<SchemaPushLosses[]>('getPushLosses', '/schemas/losses', {
      method: 'POST',
      body,
      sends: pluralize(schemas.length, 'schema'),
    });
  }

  /** The space's schemas that are not in `schemas`, and what uses each once those are pushed; writes nothing. */
  function getLeftOut(schemas: SchemaExport[]): Promise<SchemaLeftOut[]> {
    const body: SchemaPushRequest = { schemas };
    return call<SchemaLeftOut[]>('getLeftOut', '/schemas/left-out', { method: 'POST', body, sends: pluralize(schemas.length, 'schema') });
  }

  /** What still uses the deprecated schemas, fields and enum values of the space. */
  function getDeprecations(): Promise<SchemaDeprecation[]> {
    return call<SchemaDeprecation[]>('getDeprecations', '/schemas/deprecated');
  }

  return {
    getSpace,
    getSchemas,
    getTranslationKeys,
    getTranslationValues,
    createTranslationKeys,
    updateTranslationValues,
    deleteTranslationKeys,
    getPushLosses,
    getLeftOut,
    getDeprecations,
    pushSchemas,
  };
}

export type LocalessCliClient = ReturnType<typeof localessCliClient>;
