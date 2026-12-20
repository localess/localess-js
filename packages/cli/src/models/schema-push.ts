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

export interface SchemaPushResponse {
  message: string;
  counts: SchemaPushCounts;
  ids: SchemaPushIds;
}
