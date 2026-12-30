import type { ContentData, SchemaExport, SchemaField, Translations } from '@localess/model';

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

/** Something new fields of a schema no longer serve. */
export type SchemaFieldLoss = { reason: 'field-removed' | 'kind-changed' | 'schema-unlisted'; field: string; schema?: string };

export const zSchemaPush: BodySchema<{ schemas: SchemaExport[] }>;
export const zTranslationValuesCreate: BodySchema<{ values: Translations }>;
export const zTranslationValuesUpdate: BodySchema<{ values: Translations }>;
export const zTranslationKeysDelete: BodySchema<{ keys: string[] }>;

export function isTranslationKey(key: string): boolean;
export function docSchemaToExport(id: string, schema: Omit<SchemaExport, 'id'>): SchemaExport;
export function planSchemaPush(existing: Map<string, Omit<SchemaExport, 'id'>>, incoming: SchemaExport[]): SchemaPushPlan;
export function fieldLosses(before: SchemaField[], after: SchemaField[]): SchemaFieldLoss[];
export function lossesIn(
  content: ContentData,
  name: string,
  losses: SchemaFieldLoss[],
  schemas: Map<string, Omit<SchemaExport, 'id'>>
): SchemaFieldLoss[];
export function storedLocaleValues(translations: Map<string, StoredTranslation>, locale: string): Translations;
export function buildTranslationMap(rows: StoredTranslation[], locale: string, defaultLocale: string): Translations;
