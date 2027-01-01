import type { ContentData, SchemaExport, Translations } from '@localess/model';

/** The zod schema of a request body, as far as the mock uses it. */
type BodySchema<T> = {
  safeParse(body: unknown): { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } };
};

/** What a schema push would write, and why Localess refuses it (`errors`, empty when it does not). */
export type SchemaPushPlan = {
  creates: SchemaExport[];
  updates: SchemaExport[];
  unchanged: string[];
  errors: string[];
};

/** A translation as the platform stores it: its value per locale, for the locales that have one. */
export type StoredTranslation = { key: string; locales: Record<string, string> };

/** Something a push no longer serves, or serves as its field no longer has it. */
export type SchemaChangeLoss = { reason: string; field?: string; schema?: string; value?: string };
export type LossDocuments = { count: number; first: { name: string; fullSlug: string }[] };
export type PushLosses = { id: string; losses: (SchemaChangeLoss & { documents: LossDocuments })[] };
export type AcceptedLosses = { id: string; losses: SchemaChangeLoss[] };

/** Schemas by name, as stored. */
export type StoredSchemas = Map<string, Omit<SchemaExport, 'id'>>;

export const zSchemaPush: BodySchema<{ schemas: SchemaExport[]; acceptedLosses?: AcceptedLosses[]; deleteUnused?: string[] }>;
export const zTranslationValuesCreate: BodySchema<{ values: Translations }>;
export const zTranslationValuesUpdate: BodySchema<{ values: Translations }>;
export const zTranslationKeysDelete: BodySchema<{ keys: string[] }>;

export function isTranslationKey(key: string): boolean;
export function docSchemaToExport(id: string, schema: Omit<SchemaExport, 'id'>): SchemaExport;
export function planSchemaPush(existing: Map<string, Omit<SchemaExport, 'id'>>, incoming: SchemaExport[]): SchemaPushPlan;
/** Gathers what the change from `before` to `after` takes out of the documents added. */
export function collectLosses<D>(
  before: StoredSchemas,
  after: StoredSchemas,
  locales: string[]
): { add(document: D, content: ContentData): void; result(describe: (documents: D[]) => LossDocuments): PushLosses[] };
/** One schema that is deprecated or has a deprecated field or value, and what still uses them. */
export type SchemaDeprecation = {
  schema: string;
  usage?: { documents: number; fields: number };
  fields: { name: string; documents: number }[];
  values: { value: string; documents: number }[];
};
/** Counts, in the documents added, what still uses the deprecated parts of `schemas`. */
export function collectDeprecations(
  schemas: Map<string, Omit<SchemaExport, 'id'> & { name: string }>,
  locales: string[]
): { names: string[]; add(content: ContentData): void; result(documentsOf: Map<string, number>): SchemaDeprecation[] };
/** What uses a schema: fields of other schemas, its documents, and the documents holding its blocks. */
export type SchemaUsage = { fields: { schema: string; field: string }[]; contents: LossDocuments; blocks: LossDocuments };
type NamedSchemas = Map<string, Omit<SchemaExport, 'id'> & { name: string }>;
export function isSchemaInUse(usage: SchemaUsage): boolean;
export function holdsBlockOf(content: ContentData, name: string, schemas: NamedSchemas): boolean;
export function usedByFields(name: string, schemas: NamedSchemas): SchemaUsage['fields'];
/** The usages without the fields of schemas that go together, since nothing else uses them; `onlyWith` names those. */
export function leftOutUsages(usages: Map<string, SchemaUsage>): { id: string; usage: SchemaUsage; onlyWith: string[] }[];
export function unacceptedLosses(losses: PushLosses[], accepted: AcceptedLosses[]): PushLosses[];
export function lossMessages(losses: PushLosses[]): string[];
export function pushRefusedMessage(losses: PushLosses[]): string;
export function storedLocaleValues(translations: Map<string, StoredTranslation>, locale: string): Translations;
export function buildTranslationMap(rows: StoredTranslation[], locale: string, defaultLocale: string): Translations;
