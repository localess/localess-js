import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import type { AssetMetadata, Content, ContentData, ContentMetadata, Links, References, Translations } from '@localess/model';

import packageJson from '../../package.json' with { type: 'json' };
import { space as defaultSpace } from './fixtures/space.mts';
import { MANAGEMENT_PREFIX, MockManagement } from './management.mts';
import { apiError, ID_PATTERN, json, type Reply, TOKEN_PATTERN } from './replies.mts';
import type { FixtureDocument, FixtureFolder, FixtureSpace } from './types.mts';

/** A request the mock server answered, with its token masked. */
export type RecordedRequest = {
  method: string;
  path: string;
  query: Record<string, string>;
  headers: Record<string, string>;
  /** The status answered; `0` for a connection a {@link Fault} dropped. */
  status: number;
  /** Set when a {@link Fault} answered, dropped or delayed the request. */
  fault?: true;
};

/**
 * A failure the mock applies to the API requests it matches. `status` answers that status in the platform's error shape
 * (with `Retry-After`, in seconds, when `retryAfter` is set); `drop` closes the connection without an answer; `delayMs`
 * answers normally, that much later.
 */
export type Fault = {
  /** The API whose requests it matches: the CDN API when left out. */
  api?: 'cdn' | 'management';
  /** The request's path after `/api/{api}/v1/spaces/{spaceId}/`, matched exactly: `links`, `translations/de`, `contents/slugs/home`. */
  path: string;
  /** Matches only a request for this `locale` query parameter. */
  locale?: string;
  /** How many matching requests it fails; every one when left out. */
  times?: number;
} & ({ status: number; retryAfter?: number } | { drop: true } | { delayMs: number });

/** Options of {@link startMockServer}. */
export type MockServerOptions = {
  /** Port to listen on. `0`, the default, picks a free one. */
  port?: number;
  /** Interface to listen on. Defaults to `127.0.0.1`. */
  host?: string;
  /** The space to serve. Defaults to the fixtures in `fixtures/space.mts`. */
  space?: FixtureSpace;
  /** Faults to apply from the start. */
  faults?: Fault[];
  /** The version `X-Localess-Version` names on every Management API answer. Defaults to this repository's; `null` sends none. */
  platformVersion?: string | null;
  /**
   * Makes every Management API route refuse an older `@localess/cli` with the platform's `426` (its `docs/v1-api.md`). By default
   * the schema routes alone do, below {@link SCHEMAS_MINIMUM_CLI}.
   */
  minimumCliVersion?: string;
};

/** A running mock server. */
export type MockServer = {
  /** `http://<host>:<port>`, the `origin` to give the SDK. */
  origin: string;
  space: FixtureSpace;
  /** Every request answered since start or the last {@link MockServer.clearRequests}, oldest first. */
  requests: RecordedRequest[];
  clearRequests(): void;
  /** Adds faults, applied to the requests after this call. */
  addFaults(faults: Fault[]): void;
  /** Removes every fault, spent or not. */
  clearFaults(): void;
  /** Undoes every write made through the Management API. */
  reset(): void;
  close(): Promise<void>;
};

type Version = 'published' | 'draft';

type BytesReply = { status: number; bytes: Uint8Array; headers: Record<string, string> };

const CDN_PREFIX = '/api/cdn/v1/spaces/';
const CLI_AGENT = 'Localess-CLI-Client';

/** The oldest CLI the platform's schema routes answer, since 5.4.0. */
const SCHEMAS_MINIMUM_CLI = '5.4.0';
const RECORDED_HEADERS = ['x-localess-agent', 'x-localess-agent-version', 'origin', 'accept'];

/**
 * A stand-in for the Visual Editor's page, on the mock's origin: it shows the site at `?src=` in an iframe, as the editor does,
 * and answers the sync script's handshake. Unlike `about:blank`, it makes the iframe a secure context (a page on
 * `http://127.0.0.1` is one), where `crypto.subtle` exists, and of another origin than the site, as the real editor is.
 *
 * As the editor does, it takes a message only from the iframe's window, from the origin of `src`, with `owner: 'LOCALESS'`,
 * and answers `ping` with `pong`. An `unload` it also takes with a `null` source: the browser delivers it once the page that
 * sent it is gone. `window.e2eEditor` holds every message it took (`messages`), whether the page is connected
 * (`connected`: from a `ping` to an `unload`) and `send(event)`, which posts an editor event to the iframe.
 */
const EDITOR_PAGE = `<!doctype html>
<html>
  <head><title>Visual Editor stand-in</title></head>
  <body style="margin: 0">
    <iframe id="preview" title="Preview" style="width: 1024px; height: 768px; border: 0"></iframe>
    <script>
      (() => {
        const src = new URLSearchParams(location.search).get('src');
        const iframe = document.getElementById('preview');
        const origin = src ? new URL(src).origin : undefined;
        const editor = {
          messages: [],
          connected: false,
          send(event) {
            iframe.contentWindow.postMessage(event, origin);
          },
        };
        window.e2eEditor = editor;
        addEventListener('message', event => {
          if (event.origin !== origin || event.data?.owner !== 'LOCALESS') return;
          const unload = event.data.type === 'unload';
          if (event.source !== iframe.contentWindow && !(unload && event.source === null)) return;
          editor.messages.push(event.data);
          if (event.data.type === 'ping') {
            editor.connected = true;
            editor.send({ type: 'pong' });
          }
          if (event.data.type === 'unload') editor.connected = false;
        });
        if (src) iframe.src = src;
      })();
    </script>
  </body>
</html>
`;

/**
 * The Visual Editor sync script, a copy of the Localess platform's (`scripts/update-sync-script.mjs` writes it), so the
 * browser tests run the real handshake, outlines, selection and toolbar.
 */
const SYNC_SCRIPT = readFileSync(new URL('./sync-v1.js', import.meta.url), 'utf8');

function badRequest(message: string, details?: string): Reply {
  return apiError(400, 'INVALID_ARGUMENT', message, details);
}

function unauthenticated(): Reply {
  return apiError(401, 'UNAUTHENTICATED', 'Missing or invalid API token');
}

function managementRefused(): Reply {
  return apiError(401, 'UNAUTHENTICATED', 'Missing or invalid API token', {
    hint: 'Management tokens go in the Authorization header on /api/management/v1.',
  });
}

function draftDenied(): Reply {
  return apiError(403, 'PERMISSION_DENIED', 'Token type not allowed for this request', {
    requiredTypes: ['preview'],
    reason: 'This request asks for `version=draft`, which requires a preview token.',
    hint: 'Use a token of one of the required types.',
  });
}

/** The platform's error code for each status a {@link Fault} answers. */
const FAULT_CODES: Record<number, string> = {
  400: 'INVALID_ARGUMENT',
  401: 'UNAUTHENTICATED',
  403: 'PERMISSION_DENIED',
  404: 'NOT_FOUND',
  429: 'RESOURCE_EXHAUSTED',
  500: 'INTERNAL',
  503: 'UNAVAILABLE',
  504: 'DEADLINE_EXCEEDED',
};

/** Ids a document's data points to resolve only when they are UUIDs, as every id Localess 5 writes is. */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CONTENT_VERSIONS = ['published', 'draft'];
const LINK_KINDS = ['document', 'folder'];
const FLAG_VALUES = 'true or false, or no value';
const NOT_PUBLISHED =
  'This document has no published version (or does not exist). Publish it, or read version=draft with a preview token. ' +
  'This answer is cached for 10 minutes.';
const NO_DOCUMENT = 'This document does not exist.';

const TRANSFORM_PARAMS = ['w', 'h', 'q', 'f', 'fit', 'thumbnail', 'download'];
const IMAGE_FORMATS = ['webp', 'jpeg', 'png', 'avif'];
const IMAGE_FITS = ['cover', 'contain', 'inside', 'outside', 'fill'];
const MAX_OUTPUT_DIMENSION = 8192;

/** An on/off query parameter: absent or `false` is off, bare or `true` is on, anything else `undefined` (a `400`). */
function parseFlag(query: URLSearchParams, name: string): boolean | undefined {
  const values = query.getAll(name);
  if (values.length === 0 || (values.length === 1 && values[0] === 'false')) return false;
  if (values.length === 1 && (values[0] === '' || values[0] === 'true')) return true;
  return undefined;
}

/** The flags `names` of `query`, or the `400` naming the first invalid one. */
function readFlags<K extends string>(query: URLSearchParams, names: readonly K[]): Record<K, boolean> | Reply {
  const flags = {} as Record<K, boolean>;
  for (const name of names) {
    const value = parseFlag(query, name);
    if (value === undefined) return badRequest(`Invalid '${name}'.`, `${name} must be ${FLAG_VALUES}`);
    flags[name] = value;
  }
  return flags;
}

/** The `400` of an asset transform query Localess rejects, or `undefined` for one it serves. */
function transformQueryError(query: URLSearchParams): Reply | undefined {
  for (const param of ['w', 'h', 'q']) {
    const value = query.get(param) ?? '';
    if (value === '') continue;
    if (!/^-?(?:0|[1-9]\d*)$/.test(value)) return badRequest(`Unsupported '${param}' value '${value}'. Expected a whole number.`);
    const max = param === 'q' ? 100 : MAX_OUTPUT_DIMENSION;
    const parsed = Number(value);
    if (parsed < 1 || parsed > max) return badRequest(`Unsupported '${param}' value '${value}'. Expected a number between 1 and ${max}.`);
  }
  const format = query.get('f') || undefined;
  if (format !== undefined && !IMAGE_FORMATS.includes(format)) {
    return badRequest(`Unsupported 'f' value '${format}'. Expected one of: ${IMAGE_FORMATS.join(', ')}.`);
  }
  const fit = query.get('fit') || undefined;
  if (fit !== undefined && !IMAGE_FITS.includes(fit)) {
    return badRequest(`Unsupported 'fit' value '${fit}'. Expected one of: ${IMAGE_FITS.join(', ')}.`);
  }
  return undefined;
}

/** A document's or folder's metadata, as the `links` map holds it. */
export function metadataOf(item: FixtureDocument | FixtureFolder): ContentMetadata {
  const metadata: ContentMetadata = {
    id: item.id,
    kind: item.kind,
    name: item.name,
    slug: item.slug,
    fullSlug: item.fullSlug,
    parentSlug: item.parentSlug,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
  if (item.kind === 'document' && item.publishedAt) metadata.publishedAt = item.publishedAt;
  return metadata;
}

/** Ids of a document's data, from every locale, as Localess stores them next to it: non-empty `uri`s only. */
type Refs = { assets: string[]; links: string[]; references: string[] };

function refsOf(versions: Record<string, ContentData> | undefined): Refs {
  const assets = new Set<string>();
  const links = new Set<string>();
  const references = new Set<string>();
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (!value || typeof value !== 'object') return;
    const item = value as { kind?: unknown; type?: unknown; uri?: unknown };
    if (item.kind === 'asset' || item.kind === 'reference' || item.kind === 'link') {
      if (typeof item.uri !== 'string' || !item.uri) return;
      if (item.kind === 'asset') assets.add(item.uri);
      else if (item.kind === 'reference') references.add(item.uri);
      else if (item.type === 'content') links.add(item.uri);
      return;
    }
    Object.values(value).forEach(visit);
  };
  visit(Object.values(versions ?? {}));
  return { assets: [...assets].sort(), links: [...links].sort(), references: [...references].sort() };
}

const uuids = (ids: string[]) => ids.filter(id => UUID_PATTERN.test(id));

const time = (iso: string) => Date.parse(iso);

/**
 * Answers the Localess CDN API (`/api/cdn/v1`) from fixtures, the way Localess 5 does for the routes the SDK calls:
 * the checks in the platform's order (ids, `version`, the token, its type, then the query), the `cv` redirect, and
 * resolution from the ids of every locale of the version read.
 */
class MockSpace {
  readonly space: FixtureSpace;
  readonly management: MockManagement;

  constructor(space: FixtureSpace) {
    this.space = space;
    this.management = new MockManagement(space);
  }

  localeFor(requested: string | null): string {
    return requested && this.space.locales.includes(requested) ? requested : this.space.defaultLocale;
  }

  versionsOf(document: FixtureDocument, version: Version): Record<string, ContentData> | undefined {
    return version === 'draft' ? document.draft : document.published;
  }

  dataOf(document: FixtureDocument, version: Version, locale: string): ContentData | undefined {
    const versions = this.versionsOf(document, version);
    if (!versions) return undefined;
    return versions[locale] ?? versions[this.space.defaultLocale];
  }

  isVisible(document: FixtureDocument, version: Version): boolean {
    return version === 'draft' || document.published !== undefined;
  }

  /** The folders and documents `GET /links` lists for `version`: published documents only, unless a draft read. */
  linkItems(version: Version): (FixtureDocument | FixtureFolder)[] {
    return [...this.space.folders, ...this.space.documents.filter(document => this.isVisible(document, version))];
  }

  /** The `cv` of the links list: the latest change it shows. */
  linksBuiltAt(version: Version): number {
    return Math.max(
      ...this.linkItems(version).map(item =>
        time(version === 'published' && item.kind === 'document' && item.publishedAt ? item.publishedAt : item.updatedAt)
      )
    );
  }

  /**
   * The `cv` every document of the space answers to in `version`: the latest publish, or for drafts the latest edit or publish.
   * One for all, as an answer can hold other documents (`links`, `references`).
   */
  documentsChangedAt(version: Version): number {
    return Math.max(
      ...this.space.documents.flatMap(({ publishedAt, updatedAt }) => [
        ...(publishedAt ? [time(publishedAt)] : []),
        ...(version === 'draft' ? [time(updatedAt)] : []),
      ])
    );
  }

  /** The `302` to the same request with the current `cv`, when it lacks it or has an old one. */
  redirect(query: URLSearchParams, current: number, url: () => string): Reply | undefined {
    if (query.get('cv') === String(current)) return undefined;
    return { status: 302, body: undefined, headers: { Location: url(), 'Cache-Control': 'no-cache' } };
  }

  links(base: string, query: URLSearchParams, version: Version): Reply {
    const kind = query.get('kind') ?? undefined;
    if (kind !== undefined && !LINK_KINDS.includes(kind)) {
      return badRequest(`Invalid 'kind'.`, `kind must be one of: ${LINK_KINDS.join(', ')}`);
    }
    const flags = readFlags(query, ['excludeChildren']);
    if ('status' in flags) return flags;
    const { excludeChildren } = flags;
    const parentSlug = query.get('parentSlug') ?? undefined;
    const current = this.linksBuiltAt(version);
    const redirect = this.redirect(query, current, () => {
      let url = `${base}/links?cv=${current}`;
      if (parentSlug !== undefined) url += `&parentSlug=${encodeURIComponent(parentSlug)}`;
      if (excludeChildren) url += '&excludeChildren=true';
      if (kind) url += `&kind=${encodeURIComponent(kind)}`;
      if (query.has('version')) url += `&version=${encodeURIComponent(query.get('version') ?? '')}`;
      return `${url}&token=${encodeURIComponent(query.get('token') ?? '')}`;
    });
    if (redirect) return redirect;
    const links: Links = {};
    for (const item of this.linkItems(version)) {
      const inside = parentSlug
        ? item.parentSlug === parentSlug || (!excludeChildren && item.parentSlug.startsWith(`${parentSlug}/`))
        : !excludeChildren || item.parentSlug === '';
      if (inside && (!kind || item.kind === kind)) links[item.id] = metadataOf(item);
    }
    return json(200, links);
  }

  content(path: string, document: FixtureDocument | undefined, query: URLSearchParams, version: Version): Reply {
    const flags = readFlags(query, ['resolveReference', 'resolveLink', 'resolveAsset'] as const);
    if ('status' in flags) return flags;
    if (!document || !this.isVisible(document, version)) {
      return apiError(404, 'NOT_FOUND', 'Content not found', version === 'draft' ? NO_DOCUMENT : NOT_PUBLISHED);
    }
    const locale = this.localeFor(query.get('locale'));
    const current = this.documentsChangedAt(version);
    const redirect = this.redirect(query, current, () => {
      let url = `${path}?cv=${current}`;
      if (query.has('locale')) url += `&locale=${encodeURIComponent(query.get('locale') ?? '')}`;
      if (query.has('version')) url += `&version=${encodeURIComponent(query.get('version') ?? '')}`;
      url += `&token=${encodeURIComponent(query.get('token') ?? '')}`;
      if (flags.resolveReference) url += '&resolveReference=true';
      if (flags.resolveLink) url += '&resolveLink=true';
      if (flags.resolveAsset) url += '&resolveAsset=true';
      return url;
    });
    if (redirect) return redirect;
    const content: Content = { ...metadataOf(document), kind: 'document', locale, data: this.dataOf(document, version, locale) };
    const refs = refsOf(this.versionsOf(document, version));
    if (flags.resolveAsset) content.assets = this.resolveAssets(refs.assets);
    if (flags.resolveLink) content.links = this.resolveLinks(refs.links, version);
    if (flags.resolveReference) content.references = this.resolveReferences(refs.references, version, locale);
    return json(200, content, { 'Content-Language': locale });
  }

  resolveLinks(ids: string[], version: Version): Links {
    const items = this.linkItems(version);
    const links: Links = {};
    for (const id of uuids(ids)) {
      const target = items.find(item => item.id === id);
      if (target) links[id] = metadataOf(target);
    }
    return links;
  }

  resolveReferences(ids: string[], version: Version, locale: string): References {
    const references: References = {};
    for (const id of uuids(ids)) {
      const target = this.space.documents.find(document => document.id === id);
      if (!target || !this.isVisible(target, version)) continue;
      references[id] = { ...metadataOf(target), kind: 'document', locale, data: this.dataOf(target, version, locale) };
    }
    return references;
  }

  resolveAssets(ids: string[]): Record<string, AssetMetadata> {
    const assets: Record<string, AssetMetadata> = {};
    for (const id of uuids(ids)) {
      const asset = this.space.assets.find(item => item.uri === id);
      if (asset) assets[id] = asset.metadata;
    }
    return assets;
  }

  translations(base: string, requested: string, query: URLSearchParams, version: Version): Reply {
    const { published, publishedAt } = this.space.translations;
    if (version === 'published' && Object.keys(published).length === 0) {
      return apiError(404, 'NOT_FOUND', 'Translations not found', 'This space has not published its translations yet.');
    }
    const current = time(version === 'draft' ? this.management.translationsChangedAt : publishedAt);
    const redirect = this.redirect(query, current, () => {
      let url = `${base}/translations/${encodeURIComponent(requested)}?cv=${current}`;
      if (query.has('version')) url += `&version=${encodeURIComponent(query.get('version') ?? '')}`;
      return `${url}&token=${encodeURIComponent(query.get('token') ?? '')}`;
    });
    if (redirect) return redirect;
    const locale = this.localeFor(requested);
    const values: Translations = version === 'draft' ? this.management.draftTranslations(locale) : (published[locale] ?? {});
    return json(200, values, { 'Content-Language': locale });
  }

  asset(query: URLSearchParams, uri: string, variant: string | undefined): Reply | BytesReply {
    if (variant !== undefined && variant !== 'original' && variant !== 'download') return apiError(404, 'NOT_FOUND', 'Not found');
    if (variant !== undefined) {
      const offending = TRANSFORM_PARAMS.find(param => query.has(param));
      if (offending) {
        return badRequest(
          `Unsupported '${offending}' parameter on this route. It serves the stored bytes and applies no transform. ` +
            `Use GET /api/cdn/v1/spaces/{spaceId}/assets/{assetId} for transforms.`
        );
      }
    } else {
      const error = transformQueryError(query);
      if (error) return error;
    }
    const asset = this.space.assets.find(item => item.uri === uri);
    if (!asset) return apiError(404, 'NOT_FOUND', 'Not found.');
    const headers: Record<string, string> = { 'Content-Type': asset.metadata.type };
    if (variant === 'download') {
      headers['Content-Disposition'] = `attachment; filename="${asset.metadata.name}${asset.metadata.extension}"`;
    }
    return { status: 200, bytes: asset.bytes, headers };
  }

  handle(origin: string, segments: string[], query: URLSearchParams): Reply | BytesReply {
    const [spaceId, resource, ...rest] = segments;
    const base = `${origin}${CDN_PREFIX}${encodeURIComponent(spaceId ?? '')}`;
    if (spaceId === undefined || !ID_PATTERN.test(spaceId)) return badRequest(`Invalid 'spaceId'.`);
    if (resource === 'assets' && rest.length >= 1) {
      if (!ID_PATTERN.test(rest[0])) return badRequest(`Invalid 'assetId'.`);
      if (spaceId !== this.space.id) return apiError(404, 'NOT_FOUND', 'Not found.');
      return this.asset(query, rest[0], rest[1]);
    }
    if (resource === 'contents' && rest.length === 1 && !ID_PATTERN.test(rest[0])) return badRequest(`Invalid 'contentId'.`);

    const requestedVersion = query.get('version');
    if (requestedVersion !== null && !CONTENT_VERSIONS.includes(requestedVersion)) {
      return apiError(400, 'INVALID_ARGUMENT', 'Unsupported version', `version must be one of: ${CONTENT_VERSIONS.join(', ')}`);
    }
    const version: Version = requestedVersion === 'draft' ? 'draft' : 'published';
    const token = query.get('token') ?? '';
    if (!TOKEN_PATTERN.test(token)) return unauthenticated();
    if (token.startsWith('mgt_')) return managementRefused();
    if (spaceId !== this.space.id || (token !== this.space.publicToken && token !== this.space.previewToken)) return unauthenticated();
    if (version === 'draft' && token !== this.space.previewToken) return draftDenied();

    if (resource === 'links' && rest.length === 0) return this.links(base, query, version);
    if (resource === 'translations' && rest.length === 1) return this.translations(base, rest[0], query, version);
    if (resource === 'contents' && rest[0] === 'slugs' && rest.length > 1) {
      const fullSlug = rest.slice(1).join('/');
      const document = this.space.documents.find(item => item.fullSlug === fullSlug);
      if (!document) {
        const flags = readFlags(query, ['resolveReference', 'resolveLink', 'resolveAsset'] as const);
        return 'status' in flags ? flags : apiError(404, 'NOT_FOUND', 'Slug not found');
      }
      return this.content(`${base}/contents/slugs/${rest.slice(1).map(encodeURIComponent).join('/')}`, document, query, version);
    }
    if (resource === 'contents' && rest.length === 1) {
      const document = this.space.documents.find(item => item.id === rest[0]);
      return this.content(`${base}/contents/${encodeURIComponent(rest[0])}`, document, query, version);
    }
    return apiError(404, 'NOT_FOUND', 'Not found');
  }
}

function corsHeaders(request: IncomingMessage): Record<string, string> {
  const origin = request.headers.origin;
  if (!origin) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET,HEAD,OPTIONS',
    'Access-Control-Allow-Headers': request.headers['access-control-request-headers'] ?? 'content-type',
    Vary: 'Origin, Access-Control-Request-Headers',
  };
}

function maskedQuery(query: URLSearchParams): Record<string, string> {
  const masked: Record<string, string> = {};
  for (const [key, value] of query) masked[key] = key === 'token' ? '***' : value;
  return masked;
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

/** The JSON of a request's body, or `undefined` when it has none or it does not parse. */
async function readJson(request: IncomingMessage): Promise<unknown> {
  try {
    return JSON.parse(await readBody(request));
  } catch {
    return undefined;
  }
}

/** The most values one body may hold: every text, number, list and object in it counts as one. */
const REQUEST_MAX_VALUES = 100_000;

function countValues(value: unknown): number {
  if (typeof value !== 'object' || value === null) return 1;
  return Object.values(value).reduce<number>((count, child) => count + countValues(child), 1);
}

/** The platform's answer to a body of too many values: before the token is checked, and not in the API's error shape. */
const tooManyValues = (): Reply =>
  json(413, { message: 'The request holds more than 100,000 values', error: 'Payload Too Large', statusCode: 413 });

/** Whether `request` comes from a `@localess/cli` below `minimum`, compared by `major.minor.patch`. Any other client is served. */
function isCliOlderThan(minimum: string | undefined, request: IncomingMessage): minimum is string {
  const version = request.headers['x-localess-agent-version'];
  if (!minimum || request.headers['x-localess-agent'] !== CLI_AGENT || typeof version !== 'string') return false;
  const core = (value: string) => value.split('-')[0];
  return core(version).localeCompare(core(minimum), 'en', { numeric: true }) < 0;
}

/** The platform's answer to a CLI too old for an endpoint. */
const upgradeCli = (minimumVersion: string): Reply =>
  apiError(426, 'FAILED_PRECONDITION', `This endpoint needs ${CLI_AGENT} ${minimumVersion} or later`, { agent: CLI_AGENT, minimumVersion });

function recordedHeaders(request: IncomingMessage): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const name of RECORDED_HEADERS) {
    const value = request.headers[name];
    if (typeof value === 'string') headers[name] = value;
  }
  if (request.headers.authorization) headers.authorization = request.headers.authorization.replace(/\S+$/, '***');
  return headers;
}

/**
 * Starts a mock of Localess on a local port, answered from fixtures: the CDN API routes `@localess/client` and the
 * framework packages call (`links`, `contents/slugs/*`, `contents/{id}`, `translations/{locale}`, `assets/{uri}` with
 * `/original` and `/download`), the Management API routes `@localess/cli` calls ({@link MockManagement}), with the platform's
 * version in `X-Localess-Version`, and its Visual Editor sync script (`/scripts/sync-v1.js`).
 *
 * Also serves `GET /__e2e/requests` (the recorded requests, tokens masked) and `DELETE /__e2e/requests` (clears them),
 * and `GET`, `POST` (adds a JSON array of {@link Fault}s) and `DELETE` (removes them all) on `/__e2e/faults`, for checks
 * from outside the process, `POST /__e2e/reset` (undoes the Management API's writes), and `GET /__e2e/editor?src=<url>`, a stand-in for the Visual Editor's page.
 */
export async function startMockServer(options: MockServerOptions = {}): Promise<MockServer> {
  const mock = new MockSpace(options.space ?? defaultSpace);
  const requests: RecordedRequest[] = [];
  const faults: { fault: Fault; left: number }[] = [];
  const addFaults = (added: Fault[]) => {
    for (const fault of added) faults.push({ fault, left: fault.times ?? Infinity });
  };
  addFaults(options.faults ?? []);
  const takeFault = (api: Fault['api'], path: string, query: URLSearchParams): Fault | undefined => {
    const entry = faults.find(
      ({ fault, left }) =>
        left > 0 &&
        (fault.api ?? 'cdn') === api &&
        fault.path === path &&
        (fault.locale === undefined || fault.locale === query.get('locale'))
    );
    if (entry) entry.left--;
    return entry?.fault;
  };

  const { minimumCliVersion } = options;
  const version = options.platformVersion === undefined ? packageJson.version : options.platformVersion;
  const versionHeaders: Record<string, string> = version === null ? {} : { 'X-Localess-Version': version };

  const server = createServer(async (request: IncomingMessage, response: ServerResponse) => {
    const url = new URL(request.url ?? '/', 'http://mock.localess');
    const method = request.method ?? 'GET';
    const management = url.pathname.startsWith(MANAGEMENT_PREFIX);
    const apiHeaders = management ? versionHeaders : corsHeaders(request);

    let faulted = false;
    const record = (status: number) => {
      if (url.pathname.startsWith('/__e2e/')) return;
      const recorded: RecordedRequest = {
        method,
        path: url.pathname,
        query: maskedQuery(url.searchParams),
        headers: recordedHeaders(request),
        status,
      };
      requests.push(faulted ? { ...recorded, fault: true } : recorded);
    };
    const send = (status: number, headers: Record<string, string>, body?: string | Uint8Array) => {
      record(status);
      response.writeHead(status, { ...apiHeaders, ...headers });
      response.end(method === 'HEAD' ? undefined : body);
    };
    const sendReply = (reply: Reply) =>
      reply.body === undefined
        ? send(reply.status, reply.headers ?? {})
        : send(reply.status, { 'Content-Type': 'application/json; charset=utf-8', ...reply.headers }, JSON.stringify(reply.body));

    if (url.pathname === '/__e2e/requests') {
      if (method === 'DELETE') requests.length = 0;
      return sendReply(json(200, method === 'DELETE' ? [] : requests));
    }
    if (url.pathname === '/__e2e/faults') {
      if (method === 'DELETE') faults.length = 0;
      if (method === 'POST') {
        const added = await readJson(request);
        if (!Array.isArray(added)) return sendReply(badRequest('Send a JSON array of faults.'));
        addFaults(added as Fault[]);
      }
      return sendReply(
        json(
          200,
          faults.map(({ fault, left }) => ({ ...fault, left: left === Infinity ? null : left }))
        )
      );
    }
    if (url.pathname === '/__e2e/reset' && method === 'POST') {
      mock.management.reset();
      return sendReply(json(200, {}));
    }
    if (url.pathname === '/__e2e/editor') {
      return send(200, { 'Content-Type': 'text/html; charset=utf-8' }, EDITOR_PAGE);
    }
    if (method === 'OPTIONS' && !management) return send(204, {});
    if (method !== 'GET' && method !== 'HEAD' && !management)
      return sendReply(apiError(405, 'METHOD_NOT_ALLOWED', `${method} is not supported`));

    if (url.pathname === '/scripts/sync-v1.js') {
      return send(200, { 'Content-Type': 'text/javascript; charset=utf-8' }, SYNC_SCRIPT);
    }
    if (!management && !url.pathname.startsWith(CDN_PREFIX)) return sendReply(apiError(404, 'NOT_FOUND', 'Not found'));

    const segments = url.pathname
      .slice((management ? MANAGEMENT_PREFIX : CDN_PREFIX).length)
      .split('/')
      .filter(Boolean)
      .map(decodeURIComponent);
    const fault = takeFault(management ? 'management' : 'cdn', segments.slice(1).join('/'), url.searchParams);
    if (fault) {
      faulted = true;
      if ('drop' in fault) {
        record(0);
        return request.socket.destroy();
      }
      if ('status' in fault) {
        const headers = fault.retryAfter === undefined ? undefined : { 'Retry-After': String(fault.retryAfter) };
        const code = FAULT_CODES[fault.status] ?? 'UNKNOWN';
        return sendReply(apiError(fault.status, code, `Failed by an e2e fault (${fault.status}).`, undefined, headers));
      }
      await new Promise(resolve => setTimeout(resolve, fault.delayMs));
      if (response.destroyed) return;
    }
    if (management) {
      const body = await readJson(request);
      if (countValues(body) > REQUEST_MAX_VALUES) return sendReply(tooManyValues());
      const minimum = minimumCliVersion ?? (segments[1] === 'schemas' ? SCHEMAS_MINIMUM_CLI : undefined);
      if (isCliOlderThan(minimum, request)) return sendReply(upgradeCli(minimum));
      return sendReply(mock.management.handle(method, segments, request.headers.authorization, body));
    }
    const reply = mock.handle(`http://${request.headers.host ?? 'localhost'}`, segments, url.searchParams);
    if ('bytes' in reply) return send(reply.status, reply.headers, reply.bytes);
    return sendReply(reply);
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(options.port ?? 0, options.host ?? '127.0.0.1', () => resolve());
  });
  const address = server.address() as AddressInfo;
  const host = address.family === 'IPv6' ? `[${address.address}]` : address.address;

  return {
    origin: `http://${host}:${address.port}`,
    space: mock.space,
    requests,
    clearRequests: () => {
      requests.length = 0;
    },
    addFaults,
    clearFaults: () => {
      faults.length = 0;
    },
    reset: () => mock.management.reset(),
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.closeAllConnections();
        server.close(error => (error ? reject(error) : resolve()));
      }),
  };
}
