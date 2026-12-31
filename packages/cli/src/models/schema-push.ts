import type { SchemaExport } from '@localess/model';

/** Body of `POST /api/management/v1/spaces/:spaceId/schemas`: creates and updates; schemas left out are kept. */
export interface SchemaPushRequest {
  schemas: SchemaExport[];
  /** The losses the user accepted, as `…/schemas/losses` answered them: Localess refuses the push for any other. */
  acceptedLosses?: SchemaPushLosses[];
  /** Names of schemas left out, to delete with the push. Localess keeps one that is in use. */
  deleteUnused?: string[];
}

export interface SchemaPushCounts {
  created: number;
  updated: number;
  unchanged: number;
  /** Absent in the answer of a Localess before 5.4.0, as the other two below. */
  deleted?: number;
}

/** Schema names, in the order of the push. */
export interface SchemaPushIds {
  created: string[];
  updated: string[];
  deleted?: string[];
}

/** How many documents, and the first five by path. */
export interface SchemaLossDocuments {
  count: number;
  first: { name: string; fullSlug: string }[];
}

/**
 * What a push does to a field's content. All but two take it off the website: with `kind-mismatch` the old value is still
 * served, but as the field's new kind does not have it; with `translations-restored` old translations are served again,
 * instead of what is now.
 */
interface SchemaFieldLoss {
  reason: 'field-removed' | 'kind-changed' | 'kind-mismatch' | 'untranslated' | 'translations-restored' | 'source-changed';
  field: string;
}

/** The field no longer allows blocks of `schema`. */
interface SchemaUnlistedLoss {
  reason: 'schema-unlisted';
  field: string;
  schema: string;
}

/** The enum no longer has `value`. */
interface SchemaValueLoss {
  reason: 'value-removed';
  value: string;
}

/** Something a push takes out of the content Localess serves, and the documents that hold it. */
export type SchemaLoss = (SchemaFieldLoss | SchemaUnlistedLoss | SchemaValueLoss) & { documents: SchemaLossDocuments };

/** One schema of `POST /api/management/v1/spaces/:spaceId/schemas/losses`, with at least one loss. */
export interface SchemaPushLosses {
  id: string;
  losses: SchemaLoss[];
}

/**
 * One schema of `GET /api/management/v1/spaces/:spaceId/schemas/deprecated`: it, a field or a value of it is deprecated, and
 * what still uses that.
 */
export interface SchemaDeprecation {
  schema: string;
  /** Only of a deprecated schema: its documents, or those with a block of it, and the fields of other schemas that name it. */
  usage?: { documents: number; fields: number };
  /** The deprecated fields, and how many documents lose content without each. */
  fields: { name: string; documents: number }[];
  /** The same of an enum's deprecated values. */
  values: { value: string; documents: number }[];
}

export interface SchemaPushResponse {
  message: string;
  counts: SchemaPushCounts;
  ids: SchemaPushIds;
  /** The ones of `deleteUnused` that something uses, not deleted. */
  kept?: SchemaLeftOut[];
}

/**
 * One schema of `POST /api/management/v1/spaces/:spaceId/schemas/left-out`: in the space, not in the push, and what uses it
 * once the push is applied. Fields are only those of schemas that something needs.
 */
export interface SchemaLeftOut {
  id: string;
  usage: {
    fields: { schema: string; field: string }[];
    /** Its documents. */
    contents: SchemaLossDocuments;
    /** The documents holding a block of it. */
    blocks: SchemaLossDocuments;
  };
  /** The names of other schemas left out, unused too, that name this one: it is deleted only together with them. */
  onlyWith: string[];
}
