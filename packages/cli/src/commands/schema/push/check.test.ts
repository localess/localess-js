import type { SchemaExport } from '@localess/model';
import { describe, expect, it } from 'vitest';

import { findPushProblems } from './check';

const schemas = (list: unknown[]) => list as SchemaExport[];

describe('findPushProblems', () => {
  it('refuses a type change with the server message', () => {
    expect(findPushProblems(schemas([{ id: 'card', type: 'root' }]), schemas([{ id: 'card', type: 'node' }]))).toEqual([
      "Schema 'card': its type is node and can't change to root. Use a new name, or delete the schema in the app first.",
    ]);
  });

  it('refuses a new schema taking the type name of another, in the space or the push, with the server message', () => {
    const local = schemas([
      { id: 'HeroBanner', type: 'node' },
      { id: 'htmlBlock', type: 'node' },
      { id: 'hero-banner', type: 'node' },
      { id: 'blog.post', type: 'node' },
      { id: 'BlogPost', type: 'node' },
    ]);
    expect(findPushProblems(local, schemas(['HeroBanner', 'HTMLBlock'].map(id => ({ id, type: 'node' }))))).toEqual([
      "Schema 'htmlBlock' takes the type name HtmlBlock, which differs only in case from HTMLBlock of the schema 'HTMLBlock': use another name",
      "Schema 'hero-banner' takes the type name HeroBanner, as the schema 'HeroBanner' does: use another name",
      "Schema 'blog.post' takes the type name BlogPost, as the schema 'BlogPost' does: use another name",
      "Schema 'BlogPost' takes the type name BlogPost, as the schema 'blog.post' does: use another name",
    ]);
  });

  it('refuses blocks that are not a node and options that are not an enum, as the push leaves them', () => {
    const local = schemas([
      {
        id: 'page',
        type: 'root',
        fields: [
          { name: 'body', kind: 'schemas', schemas: ['home'] },
          { name: 'tone', kind: 'option', source: 'card' },
        ],
      },
      { id: 'home', type: 'root' },
    ]);
    expect(findPushProblems(local, schemas([{ id: 'card', type: 'node' }]))).toEqual([
      "Schema 'page': field 'body' allows 'home', which is not a node schema",
      "Schema 'page': field 'tone' takes its options from 'card', which is not an enum schema",
    ]);
  });

  it('names a reference to a schema that exists nowhere', () => {
    const local = schemas([{ id: 'page', type: 'root', fields: [{ name: 'hero', kind: 'schema', schemas: ['gone'] }] }]);
    expect(findPushProblems(local, [])).toEqual(["Schema 'page': field 'hero' allows 'gone', which does not exist"]);
  });

  it('accepts references to schemas the same push creates or the space already has', () => {
    const local = schemas([
      {
        id: 'page',
        type: 'root',
        fields: [
          { name: 'a', kind: 'schema', schemas: ['fresh'] },
          { name: 'b', kind: 'schemas', schemas: ['old'] },
          { name: 'c', kind: 'options', source: 'colors' },
        ],
      },
      { id: 'fresh', type: 'node' },
    ]);
    const remote = schemas([
      { id: 'old', type: 'node' },
      { id: 'colors', type: 'enum' },
    ]);
    expect(findPushProblems(local, remote)).toEqual([]);
  });

  it('checks the types a schema keeps, not the one the code asks for', () => {
    const local = schemas([
      { id: 'card', type: 'enum' },
      { id: 'page', type: 'root', fields: [{ name: 'items', kind: 'schemas', schemas: ['card'] }] },
    ]);
    expect(findPushProblems(local, schemas([{ id: 'card', type: 'node' }]))).toEqual([
      "Schema 'card': its type is node and can't change to enum. Use a new name, or delete the schema in the app first.",
    ]);
  });

  it('refuses a field name defined more than once, once per name, as the server does', () => {
    const local = schemas([
      {
        id: 'page',
        type: 'root',
        fields: [
          { name: 'title', kind: 'text' },
          { name: 'title', kind: 'textarea' },
          { name: 'title', kind: 'text' },
        ],
      },
    ]);
    expect(findPushProblems(local, [])).toEqual(["Schema 'page': field 'title' is defined more than once"]);
  });

  it('refuses a preview field that is missing or of a kind that can not be a preview', () => {
    const local = schemas([
      { id: 'page', type: 'root', previewField: 'blocks', fields: [{ name: 'blocks', kind: 'schemas', schemas: ['card'] }] },
      { id: 'card', type: 'node', previewField: 'nope', fields: [{ name: 'title', kind: 'text' }] },
      { id: 'tile', type: 'node', previewField: 'title', fields: [{ name: 'title', kind: 'text' }] },
    ]);
    expect(findPushProblems(local, [])).toEqual([
      "Schema 'page': preview field 'blocks' is a schemas field, which can not be a preview",
      "Schema 'card': preview field 'nope' is not a field of the schema",
    ]);
  });

  it('ignores unchanged schemas and schemas only in Localess', () => {
    const broken = { id: 'page', type: 'root', fields: [{ name: 'hero', kind: 'schema', schemas: ['gone'] }] };
    const stale = { id: 'old', type: 'root', fields: [{ name: 'hero', kind: 'schema', schemas: ['gone'] }] };
    expect(findPushProblems(schemas([broken]), schemas([broken, stale]))).toEqual([]);
  });
});
