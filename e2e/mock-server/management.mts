import type { SchemaExport, Space } from '@localess/model';

import {
  buildTranslationMap,
  collectDeprecations,
  collectLosses,
  docSchemaToExport,
  holdsBlockOf,
  isSchemaInUse,
  isTranslationKey,
  leftOutUsages,
  lossMessages,
  planSchemaPush,
  type PushLosses,
  pushRefusedMessage,
  type SchemaDeprecation,
  type SchemaPushPlan,
  type SchemaUsage,
  storedLocaleValues,
  type StoredTranslation,
  unacceptedLosses,
  usedByFields,
  zSchemaPush,
  zTranslationKeysDelete,
  zTranslationValuesCreate,
  zTranslationValuesUpdate,
} from './platform-rules.mjs';
import { apiError, ID_PATTERN, json, type Reply, TOKEN_PATTERN } from './replies.mts';
import type { FixtureSpace } from './types.mts';

export const MANAGEMENT_PREFIX = '/api/management/v1/spaces/';

/** Every answer of the Management API, errors included. */
const NO_STORE = { 'Cache-Control': 'no-store' };

const BEARER = /^Bearer (\S+)$/i;

const localeName = new Intl.DisplayNames(['en'], { type: 'language' });

const byteOrder = (a: string, b: string) => Buffer.compare(Buffer.from(a), Buffer.from(b));

/** How many documents, and the first five by path. */
function describeDocuments(documents: { name: string; fullSlug: string }[]): {
  count: number;
  first: { name: string; fullSlug: string }[];
} {
  const sorted = [...documents].sort((a, b) => byteOrder(a.fullSlug, b.fullSlug));
  return { count: sorted.length, first: sorted.slice(0, 5).map(({ name, fullSlug }) => ({ name, fullSlug })) };
}

const plural = (count: number) => (count === 1 ? '1 key' : `${count} keys`);

function refused(message: string, details?: unknown): Reply {
  return apiError(400, 'INVALID_ARGUMENT', message, details, NO_STORE);
}

function notFound(): Reply {
  return apiError(404, 'NOT_FOUND', 'Not found', undefined, NO_STORE);
}

function badBody(error: { issues: { path: PropertyKey[]; message: string }[] }): Reply {
  return refused('Bad request body', { issues: error.issues.map(({ path, message }) => ({ path, message })) });
}

/**
 * Answers the Localess Management API (`/api/management/v1`) for the routes `@localess/cli` calls: the space, its
 * schemas and its stored translations, read and written. What a write may hold is decided by the platform's own rules
 * (`platform-rules.mjs`). Writes change this copy of the fixtures, never the fixtures; {@link reset} restores it.
 */
export class MockManagement {
  readonly #space: FixtureSpace;
  #schemas = new Map<string, SchemaExport>();
  #translations = new Map<string, StoredTranslation>();
  #translationsChangedAt: string;

  constructor(space: FixtureSpace) {
    this.#space = space;
    this.#translationsChangedAt = space.translations.draftAt;
    this.reset();
  }

  /** Forgets every write. */
  reset(): void {
    this.#schemas = new Map(this.#space.schemas.map(schema => [schema.id, structuredClone(schema)]));
    this.#translations = new Map();
    this.#translationsChangedAt = this.#space.translations.draftAt;
    for (const [locale, values] of Object.entries(this.#space.translations.draft)) {
      for (const [key, value] of Object.entries(values)) this.#translation(key).locales[locale] = value;
    }
  }

  /** The draft translations the CDN serves for `locale`: the stored values, gaps filled from the default locale. */
  draftTranslations(locale: string): Record<string, string> {
    return buildTranslationMap(this.#sortedTranslations(), locale, this.#space.defaultLocale);
  }

  /** When the stored translations last changed: the `cv` of the drafts. */
  get translationsChangedAt(): string {
    return this.#translationsChangedAt;
  }

  /** `segments` is the path after {@link MANAGEMENT_PREFIX}, `body` the parsed JSON, or `undefined` for none. */
  handle(method: string, segments: string[], authorization: string | undefined, body: unknown): Reply {
    const [spaceId = '', ...path] = segments;
    if (!ID_PATTERN.test(spaceId)) return refused(`Invalid 'spaceId'.`);
    const token = BEARER.exec(authorization ?? '')?.[1] ?? '';
    if (!TOKEN_PATTERN.test(token) || spaceId !== this.#space.id || token !== this.#space.managementToken) {
      return apiError(401, 'UNAUTHENTICATED', 'Missing or invalid API token', undefined, { ...NO_STORE, 'WWW-Authenticate': 'Bearer' });
    }
    switch (`${method} ${path[0] ?? ''} ${path.length}`) {
      case 'GET  0':
        return json(200, this.#publicSpace(), NO_STORE);
      case 'GET schemas 1':
        return json(200, this.#exportSchemas(), NO_STORE);
      case 'GET schemas 2':
        return path[1] === 'deprecated' ? json(200, this.#deprecations(), NO_STORE) : notFound();
      case 'POST schemas 1':
        return this.#pushSchemas(body);
      case 'POST schemas 2':
        if (path[1] === 'left-out') return this.#leftOut(body);
        return path[1] === 'losses' ? this.#pushLosses(body) : notFound();
      case 'GET translations 2':
        return path[1] === 'keys' ? json(200, this.#keys(), NO_STORE) : this.#storedValues(path[1]);
      case 'POST translations 2':
        return path[1] === 'delete' ? this.#deleteKeys(body) : notFound();
      case 'POST translations 3':
        if (path[2] === 'create') return this.#createKeys(path[1], body);
        return path[2] === 'update' ? this.#updateValues(path[1], body) : notFound();
      default:
        return notFound();
    }
  }

  #publicSpace(): Space {
    const { id, name, locales, defaultLocale, createdAt, updatedAt } = this.#space;
    const locale = (id: string) => ({ id, name: localeName.of(id) ?? id });
    return { id, name, locales: locales.map(locale), defaultLocale: locale(defaultLocale), createdAt, updatedAt };
  }

  #exportSchemas(): SchemaExport[] {
    return [...this.#schemas].sort(([a], [b]) => byteOrder(a, b)).map(([id, schema]) => docSchemaToExport(id, schema));
  }

  #pushSchemas(body: unknown): Reply {
    const parsed = zSchemaPush.safeParse(body);
    if (!parsed.success) return badBody(parsed.error);
    const plan = planSchemaPush(this.#schemas, parsed.data.schemas);
    const { creates, updates, unchanged, errors } = plan;
    if (errors.length > 0) {
      return apiError(400, 'FAILED_PRECONDITION', 'Referential integrity check failed', { errors }, NO_STORE);
    }
    const losses = unacceptedLosses(this.#lossesOf(plan), parsed.data.acceptedLosses ?? []);
    if (losses.length > 0) {
      return apiError(400, 'FAILED_PRECONDITION', pushRefusedMessage(losses), { errors: lossMessages(losses), losses }, NO_STORE);
    }
    const { deleteUnused } = parsed.data;
    const changed = [...creates, ...updates];
    const asked = this.#usagesOf(changed, [...this.#schemas.keys()].filter(it => deleteUnused?.includes(it)).sort(byteOrder)); // prettier-ignore
    for (const schema of changed) this.#schemas.set(schema.id, schema);
    const kept = asked.filter(it => isSchemaInUse(it.usage));
    const deleted = asked.filter(it => !isSchemaInUse(it.usage)).map(it => it.id);
    for (const id of deleted) this.#schemas.delete(id);
    const counts = { created: creates.length, updated: updates.length, unchanged: unchanged.length, deleted: deleted.length };
    const alsoDeleted = deleteUnused ? `, deleted ${counts.deleted}` : '';
    return json(
      200,
      {
        message: `Created ${counts.created}, updated ${counts.updated}${alsoDeleted} schemas (${counts.unchanged} unchanged)`,
        counts,
        ids: { created: creates.map(it => it.id), updated: updates.map(it => it.id), deleted },
        kept,
      },
      NO_STORE
    );
  }

  /** What a push takes out of the drafts. The fixtures hold a draft per locale, as served: the default locale's is read. */
  #pushLosses(body: unknown): Reply {
    const parsed = zSchemaPush.safeParse(body);
    if (!parsed.success) return badBody(parsed.error);
    return json(200, this.#lossesOf(planSchemaPush(this.#schemas, parsed.data.schemas)), NO_STORE);
  }

  /** The schemas a push leaves out, and what uses each once it is applied. */
  #leftOut(body: unknown): Reply {
    const parsed = zSchemaPush.safeParse(body);
    if (!parsed.success) return badBody(parsed.error);
    const { creates, updates } = planSchemaPush(this.#schemas, parsed.data.schemas);
    const pushed = new Set(parsed.data.schemas.map(it => it.id));
    const names = [...this.#schemas.keys()].filter(it => !pushed.has(it)).sort(byteOrder);
    return json(200, this.#usagesOf([...creates, ...updates], names), NO_STORE);
  }

  /**
   * What uses the schemas `names` once `changed` are written, in the drafts as {@link MockManagement.#pushLosses} reads
   * them. A block that the change hides counts as well.
   */
  #usagesOf(changed: SchemaExport[], names: string[]): { id: string; usage: SchemaUsage; onlyWith: string[] }[] {
    const before = new Map([...this.#schemas].map(([name, schema]) => [name, { ...schema, name }]));
    const named = new Map([...before, ...changed.map(it => [it.id, { ...it, name: it.id }] as const)]);
    const shown = (data: Parameters<typeof holdsBlockOf>[0], name: string) =>
      holdsBlockOf(data, name, named) || holdsBlockOf(data, name, before);
    const documents = this.#space.documents.map(it => ({ ...it, data: it.draft[this.#space.defaultLocale] }));
    const usages = names.map((name): [string, SchemaUsage] => [
      name,
      {
        fields: usedByFields(name, named),
        contents: describeDocuments(documents.filter(it => it.data._schema === name)),
        blocks: describeDocuments(named.get(name)?.type === 'node' ? documents.filter(it => shown(it.data, name)) : []),
      },
    ]);
    return leftOutUsages(new Map(usages));
  }

  /** What still uses what is deprecated, counted in the drafts as {@link MockManagement.#pushLosses} reads them. */
  #deprecations(): SchemaDeprecation[] {
    // The platform names a stored schema in the row, not only by its key.
    const deprecations = collectDeprecations(new Map([...this.#schemas].map(([name, schema]) => [name, { ...schema, name }])), []);
    const documents = new Map<string, number>();
    for (const { draft } of this.#space.documents) {
      const data = draft[this.#space.defaultLocale];
      deprecations.add(data);
      documents.set(data._schema, (documents.get(data._schema) ?? 0) + 1);
    }
    return deprecations.result(documents);
  }

  #lossesOf({ creates, updates }: SchemaPushPlan): PushLosses[] {
    const after = new Map([...this.#schemas, ...[...creates, ...updates].map(({ id, ...schema }) => [id, schema] as const)]);
    const losses = collectLosses<FixtureSpace['documents'][number]>(this.#schemas, after, []);
    for (const document of this.#space.documents) losses.add(document, document.draft[this.#space.defaultLocale]);
    return losses.result(describeDocuments);
  }

  #translation(key: string): StoredTranslation {
    const translation = this.#translations.get(key) ?? { key, locales: {} };
    this.#translations.set(key, translation);
    return translation;
  }

  #sortedTranslations(): StoredTranslation[] {
    return [...this.#translations.values()].sort((a, b) => byteOrder(a.key, b.key));
  }

  #keys(): string[] {
    return this.#sortedTranslations().map(it => it.key);
  }

  #unsupportedLocale(locale: string): Reply | undefined {
    if (this.#space.locales.includes(locale)) return undefined;
    return refused('Locale not supported by this space', `Locale ${locale} is not in space locales`);
  }

  #storedValues(locale: string): Reply {
    const stored = new Map(this.#sortedTranslations().map(it => [it.key, it]));
    return this.#unsupportedLocale(locale) ?? json(200, storedLocaleValues(stored, locale), NO_STORE);
  }

  #createKeys(locale: string, body: unknown): Reply {
    const parsed = zTranslationValuesCreate.safeParse(body);
    if (!parsed.success) return badBody(parsed.error);
    const unsupported = this.#unsupportedLocale(locale);
    if (unsupported) return unsupported;
    const sent = Object.entries(parsed.data.values);
    const keys = sent.map(([key]) => key).filter(key => !isTranslationKey(key));
    if (keys.length > 0) return refused('Invalid translation keys', { keys });
    const created = sent.filter(([key]) => !this.#translations.has(key));
    for (const [key, value] of created) this.#translation(key).locales[locale] = value;
    return this.#actionAnswer(
      'created',
      sent.map(([key]) => key),
      created.map(([key]) => key)
    );
  }

  #updateValues(locale: string, body: unknown): Reply {
    const parsed = zTranslationValuesUpdate.safeParse(body);
    if (!parsed.success) return badBody(parsed.error);
    const unsupported = this.#unsupportedLocale(locale);
    if (unsupported) return unsupported;
    const sent = Object.entries(parsed.data.values);
    const updated = sent.filter(([key, value]) => {
      const translation = this.#translations.get(key);
      return translation !== undefined && translation.locales[locale] !== value;
    });
    for (const [key, value] of updated) this.#translation(key).locales[locale] = value;
    return this.#actionAnswer(
      'updated',
      sent.map(([key]) => key),
      updated.map(([key]) => key)
    );
  }

  #deleteKeys(body: unknown): Reply {
    const parsed = zTranslationKeysDelete.safeParse(body);
    if (!parsed.success) return badBody(parsed.error);
    const sent = [...new Set(parsed.data.keys)];
    return this.#actionAnswer(
      'deleted',
      sent,
      sent.filter(key => this.#translations.delete(key))
    );
  }

  #actionAnswer(verb: string, sent: string[], keys: string[]): Reply {
    if (keys.length > 0) this.#translationsChangedAt = new Date().toISOString();
    const message = keys.length > 0 ? `${plural(keys.length)} ${verb}` : `No keys ${verb}`;
    return json(200, { message, keys, skipped: sent.filter(key => !keys.includes(key)) }, NO_STORE);
  }
}
