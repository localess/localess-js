import type { SchemaField } from '@localess/model';
import { describe, expect, it } from 'vitest';

import { defineConfig, defineEnum, defineSchema } from './define.js';
import { validate } from './validate.js';

function issuesOf(config: Parameters<typeof validate>[0]) {
  return validate(config)
    .issues.filter(it => it.severity === 'error')
    .map(it => it.code);
}

function warningsOf(config: Parameters<typeof validate>[0]) {
  return validate(config)
    .issues.filter(it => it.severity === 'warning')
    .map(it => `${it.code} ${it.path}`);
}

describe('validate', () => {
  it('passes a well-formed config', () => {
    const ButtonType = defineEnum({ id: 'ButtonType', values: [{ name: 'P', value: 'primary' }] });
    const Button = defineSchema({
      id: 'Button',
      type: 'node',
      previewField: 'label',
      fields: [
        { name: 'label', kind: 'text', required: true },
        { name: 'kind', kind: 'option', source: ButtonType },
      ],
    });
    const Page = defineSchema({ id: 'Page', type: 'root', fields: [{ name: 'buttons', kind: 'schemas', schemas: [Button] }] });
    const result = validate(defineConfig({ schemas: [Page, Button, ButtonType] }));
    expect(result.ok).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it('rejects invalid and reserved schema ids', () => {
    expect(issuesOf({ schemas: [{ id: '1Bad', type: 'node' }] })).toContain('schema/invalid-id');
    expect(issuesOf({ schemas: [{ id: 'LocalessHero', type: 'node' }] })).toContain('schema/reserved-id');
    expect(issuesOf({ schemas: [{ id: 'x', type: 'node' }] })).toContain('schema/invalid-id'); // length < 2
    expect(issuesOf({ schemas: [{ id: 'hero-', type: 'node' }] })).toContain('schema/invalid-id');
    expect(issuesOf({ schemas: [{ id: 'hero banner', type: 'node' }] })).toContain('schema/invalid-id');
  });

  it('accepts the schema ids Localess accepts: -, _ and . inside', () => {
    for (const id of ['hero-banner', 'blog.post', 'my_schema', 'HeroBanner']) {
      expect(issuesOf({ schemas: [{ id, type: 'node' }] })).not.toContain('schema/invalid-id');
    }
  });

  it('refuses a schema id defined more than once (case-sensitive), once per id', () => {
    const result = validate({
      schemas: [
        { id: 'Page', type: 'root' },
        { id: 'Page', type: 'node' },
        { id: 'Page', type: 'enum', values: [{ name: 'A', value: 'a' }] },
        { id: 'page', type: 'root' },
      ],
    });
    expect(result.ok).toBe(false);
    expect(result.issues.filter(it => it.code === 'schema/duplicate-id')).toEqual([
      { severity: 'error', code: 'schema/duplicate-id', path: 'Page', message: "Schema id 'Page' is defined more than once" },
    ]);
  });

  it('reserves the ids whose type name starts with Localess, and no other', () => {
    for (const id of ['localess', 'localess-hero', 'localess_hero', 'localessHero', 'LocalessContentData']) {
      expect(issuesOf({ schemas: [{ id, type: 'node' }] }), id).toContain('schema/reserved-id');
    }
    for (const id of ['content', 'content-data', 'assets', 'links', 'locales-switcher', 'my-localess']) {
      expect(issuesOf({ schemas: [{ id, type: 'node' }] }), id).toEqual([]);
    }
  });

  it('refuses ids that take one type name (hero-banner and HeroBanner), in any case, once per later id', () => {
    const result = validate({
      schemas: [
        { id: 'HeroBanner', type: 'node' },
        { id: 'hero-banner', type: 'node' },
        { id: 'heroBanner', type: 'node' },
        { id: 'herobanner', type: 'node' },
        { id: 'Page', type: 'root' },
      ],
    } as never);
    expect(result.issues.filter(it => it.code === 'schema/type-name-clash')).toEqual([
      {
        severity: 'error',
        code: 'schema/type-name-clash',
        path: 'hero-banner',
        message: "Schema id 'hero-banner' takes the type name HeroBanner, as 'HeroBanner' does",
      },
      {
        severity: 'error',
        code: 'schema/type-name-clash',
        path: 'heroBanner',
        message: "Schema id 'heroBanner' takes the type name HeroBanner, as 'HeroBanner' does",
      },
      {
        severity: 'error',
        code: 'schema/type-name-clash',
        path: 'herobanner',
        message: "Schema id 'herobanner' takes the type name Herobanner, which differs only in case from HeroBanner of 'HeroBanner'",
      },
    ]);
  });

  it('rejects invalid, reserved, and _i18n_ field names', () => {
    const bad = (name: string) => ({ schemas: [{ id: 'Comp', type: 'node' as const, fields: [{ name, kind: 'text' as const }] }] });
    expect(issuesOf(bad('Title'))).toContain('field/invalid-name');
    expect(issuesOf(bad('_id'))).toContain('field/reserved-name');
    expect(issuesOf(bad('title_i18n_x'))).toContain('field/invalid-name');
    expect(issuesOf(bad('ok'))).toEqual([]);
    expect(issuesOf(bad('a'.repeat(50)))).toEqual([]);
    expect(issuesOf(bad('a'.repeat(51)))).toEqual(['field/invalid-name']);
  });

  it('refuses a field name defined more than once (case-sensitive), once per name', () => {
    const text = (name: string) => ({ name, kind: 'text' as const });
    const result = validate({
      schemas: [{ id: 'Page', type: 'root', fields: [text('heroTitle'), text('herotitle'), text('heroTitle'), text('heroTitle')] }],
    });
    expect(result.ok).toBe(false);
    expect(result.issues).toEqual([
      {
        severity: 'error',
        code: 'field/duplicate-name',
        path: 'Page.heroTitle',
        message: "Field name 'heroTitle' is defined more than once",
      },
    ]);
  });

  it('enforces length limits', () => {
    expect(issuesOf({ schemas: [{ id: 'Comp', type: 'node', displayName: 'x'.repeat(51) }] })).toContain('schema/display-name-too-long');
    expect(issuesOf({ schemas: [{ id: 'Comp', type: 'node', description: 'x'.repeat(251) }] })).toContain('schema/description-too-long');
    expect(
      issuesOf({ schemas: [{ id: 'Comp', type: 'node', fields: [{ name: 'ok', kind: 'text', description: 'x'.repeat(251) }] }] })
    ).toContain('field/description-too-long');
    expect(
      issuesOf({ schemas: [{ id: 'Comp', type: 'node', fields: [{ name: 'ok', kind: 'text', displayName: 'x'.repeat(51) }] }] })
    ).toContain('field/display-name-too-long');
  });

  it('refuses spaces around a display name, as Localess does', () => {
    for (const displayName of [' Card', 'Card ', 'Card\u00a0', ' ']) {
      expect(issuesOf({ schemas: [{ id: 'Kind', type: 'enum', displayName, values: [{ name: 'A', value: 'a' }] }] })).toEqual([
        'schema/display-name-spaces',
      ]);
      expect(
        issuesOf({ schemas: [{ id: 'Page', type: 'root', displayName: 'Blog Post', fields: [{ name: 'ok', kind: 'text', displayName }] }] })
      ).toEqual(['field/display-name-spaces']);
    }
  });

  it('limits a deprecated field message, and warns about one nobody would see', () => {
    const page = (field: object) => ({
      schemas: [{ id: 'Page', type: 'root' as const, fields: [{ name: 'old', kind: 'text' as const, ...field }] }],
    });
    expect(validate(page({ deprecated: true, deprecatedDescription: 'Use title' }))).toEqual({ ok: true, issues: [] });
    expect(issuesOf(page({ deprecated: true, deprecatedDescription: 'x'.repeat(251) }))).toContain('field/deprecated-description-too-long');
    expect(warningsOf(page({ deprecatedDescription: 'Use title' }))).toEqual(['field/not-deprecated Page.old']);
    // Never sent, so no reason to stop a push.
    const idle = page({ deprecatedDescription: 'x'.repeat(251) });
    expect(validate(idle).ok).toBe(true);
    expect(warningsOf(idle)).toEqual(['field/not-deprecated Page.old']);
  });

  it('refuses a deprecated field that is required', () => {
    const page = (field: object) => ({
      schemas: [{ id: 'Page', type: 'root' as const, fields: [{ name: 'old', kind: 'text' as const, ...field }] }],
    });
    expect(validate(page({ deprecated: true, required: true })).issues).toEqual([
      {
        severity: 'error',
        code: 'field/deprecated-required',
        path: 'Page.old',
        message: "Field 'old' is deprecated and can't be required: remove `required`",
      },
    ]);
    for (const field of [
      { deprecated: true, required: false },
      { deprecated: false, required: true },
    ]) {
      expect(validate(page(field)).issues).toEqual([]);
    }
  });

  it('checks the message of a deprecated schema, enum and enum value as that of a field', () => {
    const long = { deprecated: true, deprecatedDescription: 'x'.repeat(251) };
    const idle = { deprecatedDescription: 'Use blue' };
    const config = (it: object) => ({
      schemas: [
        { id: 'Page', type: 'root' as const, ...it },
        { id: 'Colors', type: 'enum' as const, values: [{ name: 'Red', value: 'red', ...it }], ...it },
      ],
    });
    expect(validate(config({ deprecated: true, deprecatedDescription: 'Use blue' }))).toEqual({ ok: true, issues: [] });
    expect(issuesOf(config(long))).toEqual([
      'schema/deprecated-description-too-long',
      'schema/deprecated-description-too-long',
      'enum/deprecated-description-too-long',
    ]);
    expect(warningsOf(config(idle))).toEqual([
      'schema/not-deprecated Page',
      'schema/not-deprecated Colors',
      'enum/not-deprecated Colors.Red',
    ]);
  });

  it('warns about a field that only deprecated ones could fill', () => {
    const config = (it: object, field: object = {}) => ({
      schemas: [
        {
          id: 'Page',
          type: 'root' as const,
          fields: [
            { name: 'color', kind: 'option' as const, source: 'Colors', required: true, ...field },
            { name: 'body', kind: 'schemas' as const, schemas: ['Banner', 'Card'], ...field },
          ],
        },
        {
          id: 'Colors',
          type: 'enum' as const,
          values: [
            { name: 'Red', value: 'red', deprecated: true },
            { name: 'Blue', value: 'blue', ...it },
          ],
        },
        { id: 'Banner', type: 'node' as const, deprecated: true },
        { id: 'Card', type: 'node' as const, ...it },
      ],
    });
    expect(warningsOf(config({}))).toEqual([]);
    expect(warningsOf(config({ deprecated: true }))).toEqual(['field/only-deprecated Page.color', 'field/only-deprecated Page.body']);
    expect(validate(config({ deprecated: true })).issues[0].message).toBe(
      "every value of 'Colors' is deprecated: editors can't fill the field, so it is not required"
    );
    // The field goes too: nothing to say.
    expect(warningsOf(config({ deprecated: true }, { deprecated: true }))).toEqual([]);
  });

  it('warns about a node no other schema lists, without failing', () => {
    const Card = { id: 'Card', type: 'node' as const, fields: [{ name: 'more', kind: 'schemas' as const, schemas: ['Card'] }] };
    const Orphan = { id: 'Orphan', type: 'node' as const };
    const Page = { id: 'Page', type: 'root' as const, fields: [{ name: 'body', kind: 'schemas' as const, schemas: ['Card'] }] };
    expect(warningsOf({ schemas: [Page, Card, Orphan] })).toEqual(['schema/unused-node Orphan']);
    expect(warningsOf({ schemas: [Card] })).toEqual(['schema/unused-node Card']);
    expect(validate({ schemas: [Orphan] }).ok).toBe(true);
  });

  it('rejects impossible ranges', () => {
    const fieldIssues = (field: object) => issuesOf({ schemas: [{ id: 'Comp', type: 'node', fields: [field as never] }] });
    expect(fieldIssues({ name: 'title', kind: 'text', minLength: 5, maxLength: 3 })).toEqual(['field/invalid-range']);
    expect(fieldIssues({ name: 'price', kind: 'number', minValue: 10, maxValue: 1 })).toEqual(['field/invalid-range']);
    expect(fieldIssues({ name: 'tags', kind: 'options', source: 'Tag', minValues: 3, maxValues: 1 })).toContain('field/invalid-range');
    expect(fieldIssues({ name: 'title', kind: 'text', minLength: -1 })).toEqual(['field/invalid-range']);
    expect(fieldIssues({ name: 'title', kind: 'text', maxLength: -1 })).toEqual(['field/invalid-range']);
    expect(fieldIssues({ name: 'price', kind: 'number', minValue: -10, maxValue: -1 })).toEqual([]);
    expect(fieldIssues({ name: 'title', kind: 'text', minLength: 3, maxLength: 3 })).toEqual([]);
    expect(
      validate({ schemas: [{ id: 'Comp', type: 'node', fields: [{ name: 'title', kind: 'text', minLength: 5, maxLength: 3 }] }] }).issues[0]
        .message
    ).toBe('Field minLength (5) is greater than maxLength (3): no value can satisfy both');
  });

  it('rejects invalid labels on schemas', () => {
    expect(issuesOf({ schemas: [{ id: 'Comp', type: 'node', labels: ['a b'] }] })).toContain('schema/invalid-label');
    for (const space of ['\t', '\n', '\u00a0', '\u3000']) {
      expect(issuesOf({ schemas: [{ id: 'Comp', type: 'node', labels: [`a${space}b`] }] }), JSON.stringify(space)).toEqual([
        'schema/invalid-label',
      ]);
    }
    expect(issuesOf({ schemas: [{ id: 'Comp', type: 'node', labels: ['x'] }] })).toContain('schema/invalid-label');
    expect(issuesOf({ schemas: [{ id: 'Comp', type: 'node', labels: ['ok'] }] })).toEqual([]);
  });

  it('validates enum value names and values', () => {
    expect(issuesOf({ schemas: [{ id: 'Kind', type: 'enum', values: [{ name: '', value: 'a' }] }] })).toContain('enum/invalid-value-name');
    expect(issuesOf({ schemas: [{ id: 'Kind', type: 'enum', values: [{ name: 'A', value: 'a b' }] }] })).toContain('enum/invalid-value');
    expect(issuesOf({ schemas: [{ id: 'Kind', type: 'enum', values: [{ name: 'A', value: 'a' }] }] })).toEqual([]);
    // single-character values are allowed
    expect(issuesOf({ schemas: [{ id: 'Kind', type: 'enum', values: [{ name: 'A', value: 'a' }] }] })).toEqual([]);
    // a name with spaces around is refused, as Localess refuses it
    expect(issuesOf({ schemas: [{ id: 'Kind', type: 'enum', values: [{ name: ' A', value: 'a' }] }] })).toContain(
      'enum/invalid-value-name'
    );
  });

  it('refuses an enum value used twice, and warns about a name used twice', () => {
    const Size = (values: { name: string; value: string }[]) => ({ schemas: [{ id: 'Size', type: 'enum' as const, values }] });

    expect(
      issuesOf(
        Size([
          { name: 'Large', value: 'l' },
          { name: 'Big', value: 'l' },
        ])
      )
    ).toEqual(['enum/duplicate-value']);
    expect(
      warningsOf(
        Size([
          { name: 'Large', value: 'l' },
          { name: 'Large', value: 'xl' },
        ])
      )
    ).toEqual(['enum/duplicate-name Size.Large']);
    expect(
      validate(
        Size([
          { name: 'Large', value: 'l' },
          { name: 'Large', value: 'xl' },
        ])
      ).ok
    ).toBe(true);
  });

  it.each([
    [{ kind: 'date', minDate: '2026-02-30' }, 'Field minDate (2026-02-30) is not a date (YYYY-MM-DD)'],
    [{ kind: 'date', maxDate: 'today' }, 'Field maxDate (today) is not a date (YYYY-MM-DD)'],
    [{ kind: 'date', minDate: '' }, 'Field minDate () is not a date (YYYY-MM-DD)'],
    [{ kind: 'date', minDate: 20260101 }, 'Field minDate (20260101) is not a date (YYYY-MM-DD)'],
    [{ kind: 'datetime', minDate: '2026-02-01' }, 'Field minDate (2026-02-01) is not a datetime (YYYY-MM-DDTHH:mm)'],
    [{ kind: 'datetime', maxDate: '2026-02-01T10:30Z' }, 'Field maxDate (2026-02-01T10:30Z) is not a datetime (YYYY-MM-DDTHH:mm)'],
    [
      { kind: 'date', minDate: '2026-02-01', maxDate: '2026-01-31' },
      'Field minDate (2026-02-01) is after maxDate (2026-01-31): no value can satisfy both',
    ],
  ])('refuses the date limits of %o', (limits, message) => {
    const field = { name: 'day', ...limits } as unknown as SchemaField;
    const { issues } = validate({ schemas: [{ id: 'Comp', type: 'root', fields: [field] }] });
    expect(issues.map(it => [it.code, it.message])).toEqual([['field/invalid-range', message]]);
  });

  it('warns about an options field whose minValues its enum cannot reach', () => {
    const size = {
      id: 'Size',
      type: 'enum',
      values: [
        { name: 'S', value: 's' },
        { name: 'L', value: 'l' },
      ],
    } as const;
    const page = (minValues: number) =>
      ({
        id: 'Page',
        type: 'root',
        fields: [{ name: 'sizes', kind: 'options', source: 'Size', minValues }],
      }) as const;

    expect(warningsOf({ schemas: [size, page(3)] })).toEqual(['field/min-values-unreachable Page.sizes']);
    expect(warningsOf({ schemas: [size, page(2)] })).toEqual([]);
    expect(validate({ schemas: [size, page(3)] } as never).ok).toBe(true);
  });

  it('refuses a length or a count that is not a whole number', () => {
    const fieldIssues = (field: object) => issuesOf({ schemas: [{ id: 'Comp', type: 'node', fields: [field as never] }] });
    expect(fieldIssues({ name: 'tags', kind: 'options', source: 'Tag', minValues: 1.5 })).toContain('field/invalid-range');
    expect(fieldIssues({ name: 'title', kind: 'text', maxLength: 2.5 })).toEqual(['field/invalid-range']);
    expect(fieldIssues({ name: 'price', kind: 'number', minValue: 0.5 })).toEqual([]);
  });

  it('refuses a limit that is not a number', () => {
    const problems = (field: object) =>
      validate({ schemas: [{ id: 'Comp', type: 'root', fields: [field as never] }] }).issues.map(it => [it.code, it.message]);
    expect(problems({ name: 'files', kind: 'assets', minValues: '2' })).toEqual([
      ['field/invalid-range', 'Field minValues (2) is not a number'],
    ]);
    expect(problems({ name: 'title', kind: 'text', maxLength: null })).toEqual([
      ['field/invalid-range', 'Field maxLength (null) is not a number'],
    ]);
    expect(problems({ name: 'price', kind: 'number', minValue: NaN })).toEqual([
      ['field/invalid-range', 'Field minValue (NaN) is not a number'],
    ]);
    expect(problems({ name: 'price', kind: 'number', maxValue: Infinity })).toEqual([
      ['field/invalid-range', 'Field maxValue (Infinity) is not a number'],
    ]);
    expect(problems({ name: 'files', kind: 'assets', maxValues: undefined })).toEqual([]);
  });

  it.each([
    [{ kind: 'asset', fileType: 'image', maxValues: 3 }, 'maxValues'],
    [{ kind: 'text', minDate: 20260101 }, 'minDate'],
    [{ kind: 'boolean', source: 'Size' }, 'source'],
    [{ kind: 'assets', fileTypes: ['image'] }, 'fileTypes'],
  ])('refuses a property the kind does not have: %o', (settings, property) => {
    const field = { name: 'item', ...settings } as unknown as SchemaField;
    const { issues } = validate({ schemas: [{ id: 'Comp', type: 'root', fields: [field] }] });
    expect(issues).toEqual([
      {
        severity: 'error',
        code: 'field/unsupported-property',
        path: 'Comp.item',
        message: `${settings.kind} fields have no '${property}': Localess drops it`,
      },
    ]);
  });

  it('says nothing else of a property the kind does not have, nor of one that is undefined', () => {
    const issues = (settings: object) =>
      issuesOf({ schemas: [{ id: 'Comp', type: 'root', fields: [{ name: 'item', kind: 'asset', ...settings } as never] }] });
    expect(issues({ maxValues: -1 })).toEqual(['field/unsupported-property']);
    expect(issues({ maxValues: undefined })).toEqual([]);
  });

  it.each(['img', 'TEXT', 'constructor', undefined])('refuses a kind there is none of: %s', kind => {
    const field = { name: 'item', kind, translatable: true, maxValues: -1 } as unknown as SchemaField;
    const { ok, issues } = validate({ schemas: [{ id: 'Comp', type: 'root', fields: [field] }] });
    expect(ok).toBe(false);
    expect(issues.map(it => [it.code, it.path])).toEqual([['field/invalid-kind', 'Comp.item']]);
    expect(issues[0].message).toMatch(new RegExp(`^Field kind '${kind}' must be one of: text, textarea, .*, schemas$`));
  });

  it('warns about an enum without values', () => {
    expect(warningsOf({ schemas: [{ id: 'Size', type: 'enum' }] })).toEqual(['enum/no-values Size']);
    expect(warningsOf({ schemas: [{ id: 'Size', type: 'enum', values: [] }] })).toEqual(['enum/no-values Size']);
    expect(validate({ schemas: [{ id: 'Size', type: 'enum' }] }).ok).toBe(true);
  });

  it('cross-checks references', () => {
    // `option` source must resolve to an `enum` in the config
    expect(issuesOf({ schemas: [{ id: 'Comp', type: 'node', fields: [{ name: 'kind', kind: 'option', source: 'Missing' }] }] })).toContain(
      'field/unresolved-source'
    );
    // source pointing at a component is an error
    expect(
      issuesOf({
        schemas: [
          { id: 'Other', type: 'node' },
          { id: 'Comp', type: 'node', fields: [{ name: 'kind', kind: 'option', source: 'Other' }] },
        ],
      })
    ).toContain('field/source-not-enum');
    // `options` behaves the same as `option`
    expect(
      issuesOf({ schemas: [{ id: 'Comp', type: 'node', fields: [{ name: 'kinds', kind: 'options', source: 'Missing' }] }] })
    ).toContain('field/unresolved-source');
    // `schema`/`schemas` refs must resolve to components
    expect(
      issuesOf({ schemas: [{ id: 'Comp', type: 'node', fields: [{ name: 'blocks', kind: 'schemas', schemas: ['Missing'] }] }] })
    ).toContain('field/unresolved-schema-ref');
    expect(
      issuesOf({ schemas: [{ id: 'Comp', type: 'node', fields: [{ name: 'hero', kind: 'schema', schemas: ['Missing'] }] }] })
    ).toContain('field/unresolved-schema-ref');
    // `schema`/`schemas` refs pointing at an `enum` are errors
    expect(
      issuesOf({
        schemas: [
          { id: 'Kind', type: 'enum' },
          { id: 'Comp', type: 'node', fields: [{ name: 'blocks', kind: 'schemas', schemas: ['Kind'] }] },
        ],
      })
    ).toContain('field/schema-ref-is-enum');
    // `schema`/`schemas` refs pointing at a `root` are errors — the editor only offers `node` schemas
    expect(
      issuesOf({
        schemas: [
          { id: 'Page', type: 'root' },
          { id: 'Comp', type: 'node', fields: [{ name: 'blocks', kind: 'schemas', schemas: ['Page'] }] },
        ],
      })
    ).toContain('field/schema-ref-is-root');
    // `reference`/`references`/`schema`/`schemas` cannot be translatable — the editor never translates them
    for (const field of [
      { name: 'author', kind: 'reference', translatable: true },
      { name: 'related', kind: 'references', translatable: true },
      { name: 'hero', kind: 'schema', schemas: ['Leaf'], translatable: true },
      { name: 'blocks', kind: 'schemas', schemas: ['Leaf'], translatable: true },
    ]) {
      expect(
        issuesOf({
          schemas: [
            { id: 'Leaf', type: 'node' },
            { id: 'Comp', type: 'node', fields: [field as never] },
          ],
        })
      ).toEqual(['field/translatable-unsupported']);
    }
    expect(issuesOf({ schemas: [{ id: 'Comp', type: 'node', fields: [{ name: 'title', kind: 'text', translatable: true }] }] })).toEqual(
      []
    );
    // `schema`/`schemas` must list at least one schema — the editor offers nothing otherwise
    expect(issuesOf({ schemas: [{ id: 'Comp', type: 'node', fields: [{ name: 'hero', kind: 'schema' } as never] }] })).toContain(
      'field/missing-schemas'
    );
    expect(issuesOf({ schemas: [{ id: 'Comp', type: 'node', fields: [{ name: 'blocks', kind: 'schemas', schemas: [] }] }] })).toContain(
      'field/missing-schemas'
    );
    expect(
      issuesOf({
        schemas: [
          { id: 'Leaf', type: 'node' },
          { id: 'Comp', type: 'node', fields: [{ name: 'blocks', kind: 'schemas', schemas: ['Leaf'] }] },
        ],
      })
    ).toEqual([]);
    // previewField must exist
    expect(issuesOf({ schemas: [{ id: 'Comp', type: 'node', previewField: 'nope', fields: [] }] })).toContain(
      'schema/unknown-preview-field'
    );
    expect(issuesOf({ schemas: [{ id: 'Comp', type: 'node', previewField: 'label', fields: [{ name: 'label', kind: 'text' }] }] })).toEqual(
      []
    );
  });

  it.each(['richtext', 'markdown', 'link', 'reference', 'references', 'asset', 'assets', 'schema', 'schemas'] as const)(
    'refuses a %s field as previewField, as Localess does',
    kind => {
      const result = validate({
        schemas: [{ id: 'Comp', type: 'node', previewField: 'body', fields: [{ name: 'body', kind } as never] }],
      });
      expect(result.issues).toContainEqual({
        severity: 'error',
        code: 'schema/preview-field-kind',
        path: 'Comp',
        message: `previewField 'body' is a ${kind} field, which can not be a preview`,
      });
    }
  );

  it.each(['text', 'textarea', 'number', 'color', 'date', 'datetime', 'boolean'] as const)('accepts a %s field as previewField', kind => {
    expect(issuesOf({ schemas: [{ id: 'Comp', type: 'node', previewField: 'title', fields: [{ name: 'title', kind }] }] })).toEqual([]);
  });

  it('validates every schema in the config, not just the first', () => {
    const issues = issuesOf({
      schemas: [
        { id: '1Bad', type: 'node' },
        { id: '2AlsoBad', type: 'node' },
      ],
    });
    expect(issues.filter(code => code === 'schema/invalid-id')).toHaveLength(2);
  });

  it('ok is false only when there is at least one error (issues can be non-empty with only warnings)', () => {
    const result = validate({ schemas: [{ id: 'Comp', type: 'node' }] });
    expect(result.ok).toBe(true);
  });
});
