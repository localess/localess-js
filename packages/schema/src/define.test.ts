import { describe, expect, it } from 'vitest';

import { defineConfig, defineEnum, defineSchema } from './define.js';

const ButtonType = defineEnum({
  id: 'ButtonType',
  values: [
    { name: 'Primary', value: 'primary' },
    { name: 'Secondary', value: 'secondary' },
  ],
});

describe('defineEnum', () => {
  it('injects type enum and returns the definition', () => {
    expect(ButtonType.type).toBe('enum');
    expect(ButtonType.id).toBe('ButtonType');
  });
});

describe('defineSchema', () => {
  it('normalizes by-value enum refs in option source to the enum id', () => {
    const Button = defineSchema({
      id: 'Button',
      type: 'node',
      fields: [{ name: 'kind', kind: 'option', source: ButtonType }],
    });
    expect(Button.fields?.[0]).toEqual({ name: 'kind', kind: 'option', source: 'ButtonType' });
  });

  it('normalizes by-value schema refs in schemas to id strings, mixed with plain strings', () => {
    const Button = defineSchema({ id: 'Button', type: 'node', fields: [] });
    const Page = defineSchema({
      id: 'Page',
      type: 'root',
      fields: [{ name: 'blocks', kind: 'schemas', schemas: [Button, 'Section'] }],
    });
    expect(Page.fields?.[0]).toEqual({ name: 'blocks', kind: 'schemas', schemas: ['Button', 'Section'] });
  });

  it('throws on duplicate field names', () => {
    expect(() =>
      defineSchema({
        id: 'Bad',
        type: 'node',
        fields: [
          { name: 'label', kind: 'text' },
          { name: 'label', kind: 'number' },
        ],
      })
    ).toThrow(/duplicate field/i);
  });
});

describe('defineConfig', () => {
  it('returns the config and throws on duplicate schema ids', () => {
    const A = defineSchema({ id: 'Alpha', type: 'node' });
    const config = defineConfig({ schemas: [A, ButtonType] });
    expect(config.schemas).toHaveLength(2);
    expect(() => defineConfig({ schemas: [A, defineSchema({ id: 'Alpha', type: 'root' })] })).toThrow(/duplicate schema id/i);
  });
});
