import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { SchemaExport, SchemaField } from '@localess/model';
import { type LocalessSchemaConfig, toSchemaExport, validate } from '@localess/schema';

import { docSchemaToExport, planSchemaPush, zSchemaPush } from './platform-rules.mjs';

// The SDK decides by itself what a field may hold and what of it is sent. Localess decides the same when its editor saves
// a schema, and when it takes, exports and compares one. Where the two differ, `schema diff` shows changes nobody made, so
// they are compared here with the platform's own code.

/** What a field of each kind can not do without. */
const KINDS = {
  text: {},
  textarea: {},
  richtext: {},
  markdown: {},
  number: {},
  color: {},
  date: {},
  datetime: {},
  boolean: {},
  option: { source: 'size' },
  options: { source: 'size' },
  link: {},
  reference: {},
  references: {},
  asset: {},
  assets: {},
  schema: { schemas: ['card'] },
  schemas: { schemas: ['card'] },
} satisfies Record<SchemaField['kind'], object>;

const kinds = Object.entries(KINDS) as [SchemaField['kind'], object][];

const SIZE = { id: 'size', type: 'enum', values: [{ name: 'S', value: 's' }] };
const CARD = { id: 'card', type: 'node' };
const configOf = (...schemas: object[]) => ({ schemas: [SIZE, CARD, ...schemas] }) as unknown as LocalessSchemaConfig;
const pageOf = (field: object) => ({ id: 'page', type: 'root', fields: [field] });

function pushed(body: unknown): SchemaExport[] {
  const parsed = zSchemaPush.safeParse(body);
  assert.ok(parsed.success, JSON.stringify(parsed.success ? '' : parsed.error.issues));
  return parsed.data.schemas;
}

describe('a schema in code and in Localess', () => {
  for (const [kind, own] of kinds) {
    it(`${kind}: validate() refuses the settings Localess drops, and no other`, () => {
      const day = kind === 'datetime' ? '2026-01-01T09:00' : '2026-01-01';
      const every = {
        name: 'item',
        kind,
        displayName: 'Item',
        description: 'An item',
        required: true,
        translatable: true,
        minLength: 1,
        maxLength: 2,
        minValue: 1,
        maxValue: 2,
        minValues: 1,
        maxValues: 1,
        minDate: day,
        maxDate: day,
        source: 'size',
        schemas: ['card'],
        path: 'posts',
        fileType: 'image',
        ...own,
      };
      const [page] = pushed({ schemas: [pageOf(every)] });
      const kept = Object.keys((page as { fields: object[] }).fields[0]);
      const dropped = Object.keys(every).filter(it => !kept.includes(it));

      const { issues } = validate(configOf(pageOf(every)));
      const refused = issues.flatMap(({ code, message }) => {
        if (code === 'field/translatable-unsupported') return ['translatable'];
        return code === 'field/unsupported-property' ? [/no '(\w+)'/.exec(message)![1]] : [];
      });
      assert.deepEqual(refused.sort(), dropped.sort());
    });
  }

  for (const [kind, own] of kinds) {
    it(`${kind}: what says nothing is left out by both, and what Localess stores is no change for the code`, () => {
      const field = { name: 'item', kind, ...own };
      const idle = { displayName: '', description: '', deprecated: false, deprecatedDescription: 'Gone' };
      const translatable = ['reference', 'references', 'schema', 'schemas'].includes(kind) ? {} : { translatable: false };
      const files = kind === 'asset' || kind === 'assets' ? { fileType: 'any' } : {};
      const path = kind === 'reference' || kind === 'references' ? { path: '' } : {};
      const schemas = [
        { ...pageOf({ ...field, ...idle, required: false, ...translatable, ...files, ...path }), ...idle, labels: [], previewField: '' },
        pageOf({ ...field, deprecated: true, deprecatedDescription: 'Use more' }),
        pageOf({ ...field, displayName: 'Item', description: 'An item', required: true }),
      ];
      const [plain, ...others] = schemas.map(schema => {
        const [sent] = toSchemaExport(configOf(schema)).slice(-1);
        const { creates, errors } = planSchemaPush(
          new Map([SIZE, CARD].map(it => [it.id, it as SchemaExport])),
          pushed({ schemas: [schema] })
        );
        assert.deepEqual(errors, []);
        assert.deepEqual(creates, [sent], 'the SDK sends what Localess stores');
        assert.deepEqual(docSchemaToExport('page', schema as unknown as SchemaExport), sent, 'and what Localess exports');
        assert.deepEqual(planSchemaPush(new Map([['page', schema as unknown as SchemaExport]]), [sent]).updates, [], 'so nothing changes');
        return sent;
      });
      assert.deepEqual(plain, pageOf(field));
      assert.deepEqual(others, schemas.slice(1));
    });
  }

  it('an enum and its values: the same', () => {
    const red = { name: 'Red', value: 'red' };
    const idle = { deprecated: false, deprecatedDescription: 'Gone' };
    const blue = { name: 'Blue', value: 'blue', deprecated: true };
    const schema = {
      id: 'color',
      type: 'enum',
      displayName: '',
      ...idle,
      values: [
        { ...red, ...idle },
        { ...blue, deprecatedDescription: '' },
      ],
    };
    const [sent] = toSchemaExport(configOf(schema)).slice(-1);
    assert.deepEqual(sent, { id: 'color', type: 'enum', values: [red, blue] });
    assert.deepEqual(planSchemaPush(new Map(), pushed({ schemas: [schema] })).creates, [sent]);
    assert.deepEqual(docSchemaToExport('color', schema as unknown as SchemaExport), sent);
  });

  it('a deprecated and required field: refused by both', () => {
    const page = pageOf({ name: 'title', kind: 'text', deprecated: true, required: true });
    assert.ok(validate(configOf(page)).issues.some(it => it.code === 'field/deprecated-required'));
    const parsed = zSchemaPush.safeParse({ schemas: toSchemaExport(configOf(page)).slice(-1) });
    assert.deepEqual(!parsed.success && parsed.error.issues.map(it => it.path), [['schemas', 0, 'fields', 0, 'required']]);
  });
});
