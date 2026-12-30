import type { SchemaExport } from '@localess/model';

/** Body of `POST /api/management/v1/spaces/:spaceId/schemas`: creates and updates only (schemas left out are kept). */
export interface SchemaPushRequest {
  schemas: SchemaExport[];
}

export interface SchemaPushCounts {
  created: number;
  updated: number;
  unchanged: number;
}

/** Schema names, in the order of the push. */
export interface SchemaPushIds {
  created: string[];
  updated: string[];
}

/** How many documents, and the first five by path. */
export interface SchemaLossDocuments {
  count: number;
  first: { name: string; fullSlug: string }[];
}

/** Something a push takes out of the content Localess serves, and the documents that hold it. */
export interface SchemaLoss {
  /** The field is gone, changed between a value and blocks, or no longer allows `schema`. */
  reason: 'field-removed' | 'kind-changed' | 'schema-unlisted';
  field: string;
  schema?: string;
  documents: SchemaLossDocuments;
}

/** One schema of `POST /api/management/v1/spaces/:spaceId/schemas/losses`, with at least one loss. */
export interface SchemaPushLosses {
  id: string;
  losses: SchemaLoss[];
}

export interface SchemaPushResponse {
  message: string;
  counts: SchemaPushCounts;
  ids: SchemaPushIds;
}
