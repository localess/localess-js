import { describe, expect, it } from 'vitest';

import type { SchemaExport } from '../../../models';
import { findPushProblems } from './check';

const schemas = (list: unknown[]) => list as SchemaExport[];

describe('findPushProblems', () => {
  it('refuses a type change with the server message', () => {
    expect(findPushProblems(schemas([{ id: 'card', type: 'ROOT' }]), schemas([{ id: 'card', type: 'NODE' }]))).toEqual([
      "Schema 'card': its type is NODE and can't change to ROOT. Use a new name, or delete the schema in the app first.",
    ]);
  });

  it('refuses blocks that are not a NODE and options that are not an ENUM, as the push leaves them', () => {
    const local = schemas([
      {
        id: 'page',
        type: 'ROOT',
        fields: [
          { name: 'body', kind: 'SCHEMAS', schemas: ['home'] },
          { name: 'tone', kind: 'OPTION', source: 'card' },
        ],
      },
      { id: 'home', type: 'ROOT' },
    ]);
    expect(findPushProblems(local, schemas([{ id: 'card', type: 'NODE' }]))).toEqual([
      "Schema 'page': field 'body' allows 'home', which is not a NODE schema",
      "Schema 'page': field 'tone' takes its options from 'card', which is not an ENUM schema",
    ]);
  });

  it('names a reference to a schema that exists nowhere', () => {
    const local = schemas([{ id: 'page', type: 'ROOT', fields: [{ name: 'hero', kind: 'SCHEMA', schemas: ['gone'] }] }]);
    expect(findPushProblems(local, [])).toEqual(["Schema 'page': field 'hero' allows 'gone', which does not exist"]);
  });

  it('accepts references to schemas the same push creates or the space already has', () => {
    const local = schemas([
      {
        id: 'page',
        type: 'ROOT',
        fields: [
          { name: 'a', kind: 'SCHEMA', schemas: ['fresh'] },
          { name: 'b', kind: 'SCHEMAS', schemas: ['old'] },
          { name: 'c', kind: 'OPTIONS', source: 'colors' },
        ],
      },
      { id: 'fresh', type: 'NODE' },
    ]);
    const remote = schemas([
      { id: 'old', type: 'NODE' },
      { id: 'colors', type: 'ENUM' },
    ]);
    expect(findPushProblems(local, remote)).toEqual([]);
  });

  it('checks the types a schema keeps, not the one the code asks for', () => {
    const local = schemas([
      { id: 'card', type: 'ENUM' },
      { id: 'page', type: 'ROOT', fields: [{ name: 'items', kind: 'SCHEMAS', schemas: ['card'] }] },
    ]);
    expect(findPushProblems(local, schemas([{ id: 'card', type: 'NODE' }]))).toEqual([
      "Schema 'card': its type is NODE and can't change to ENUM. Use a new name, or delete the schema in the app first.",
    ]);
  });

  it('refuses a field name defined more than once, once per name, as the server does', () => {
    const local = schemas([
      {
        id: 'page',
        type: 'ROOT',
        fields: [
          { name: 'title', kind: 'TEXT' },
          { name: 'title', kind: 'TEXTAREA' },
          { name: 'title', kind: 'TEXT' },
        ],
      },
    ]);
    expect(findPushProblems(local, [])).toEqual(["Schema 'page': field 'title' is defined more than once"]);
  });

  it('refuses a preview field that is missing or of a kind that can not be a preview', () => {
    const local = schemas([
      { id: 'page', type: 'ROOT', previewField: 'blocks', fields: [{ name: 'blocks', kind: 'SCHEMAS', schemas: ['card'] }] },
      { id: 'card', type: 'NODE', previewField: 'nope', fields: [{ name: 'title', kind: 'TEXT' }] },
      { id: 'tile', type: 'NODE', previewField: 'title', fields: [{ name: 'title', kind: 'TEXT' }] },
    ]);
    expect(findPushProblems(local, [])).toEqual([
      "Schema 'page': preview field 'blocks' is a SCHEMAS field, which can not be a preview",
      "Schema 'card': preview field 'nope' is not a field of the schema",
    ]);
  });

  it('ignores unchanged schemas and schemas only in Localess', () => {
    const broken = { id: 'page', type: 'ROOT', fields: [{ name: 'hero', kind: 'SCHEMA', schemas: ['gone'] }] };
    const stale = { id: 'old', type: 'ROOT', fields: [{ name: 'hero', kind: 'SCHEMA', schemas: ['gone'] }] };
    expect(findPushProblems(schemas([broken]), schemas([broken, stale]))).toEqual([]);
  });
});
