import { describe, expect, it } from 'vitest';

import type { LocalessRichTextNode } from './model.js';
import { normalizeInput } from './normalize.js';

const para: LocalessRichTextNode = { type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] };

describe('normalizeInput', () => {
  it('returns [] for null, undefined, and shapeless objects', () => {
    expect(normalizeInput(null)).toEqual([]);
    expect(normalizeInput(undefined)).toEqual([]);
    expect(normalizeInput({} as any)).toEqual([]);
  });
  it('unwraps a doc to its content', () => {
    expect(normalizeInput({ type: 'doc', content: [para] })).toEqual([para]);
  });
  it('returns [] for a doc without content', () => {
    expect(normalizeInput({ type: 'doc' })).toEqual([]);
  });
  it('wraps a single node in an array', () => {
    expect(normalizeInput(para)).toEqual([para]);
  });
  it('passes an array through', () => {
    expect(normalizeInput([para, para])).toEqual([para, para]);
  });
  it('injects recursive per-type counter keys when withKeys is true', () => {
    const nodes = normalizeInput({ type: 'doc', content: [para, para] }, { withKeys: true }) as any[];
    expect(nodes[0]._key).toBe('paragraph-1');
    expect(nodes[1]._key).toBe('paragraph-2');
    expect(nodes[0].content[0]._key).toBe('text-1');
    expect(nodes[1].content[0]._key).toBe('text-2');
  });
  it('drops top-level entries that are not nodes', () => {
    expect(normalizeInput([null, para, 'x', 1, {}] as any)).toEqual([para]);
    expect(normalizeInput({ type: 'doc', content: [undefined, para] } as any)).toEqual([para]);
  });
  it('cleans every depth when injecting keys', () => {
    const input = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [null, { type: 'text', text: 'a' }] },
        { type: 'paragraph', content: 'x' },
      ],
    };
    const nodes = normalizeInput(input as any, { withKeys: true }) as any[];
    expect(nodes[0].content).toEqual([{ type: 'text', text: 'a', _key: 'text-1' }]);
    expect(nodes[1].content).toEqual([]);
    expect('content' in normalizeInput({ type: 'horizontalRule' }, { withKeys: true })[0]).toBe(false);
  });
  it('does not mutate the input when injecting keys', () => {
    const doc = { type: 'doc', content: [structuredClone(para)] } as any;
    normalizeInput(doc, { withKeys: true });
    expect(doc.content[0]._key).toBeUndefined();
  });
});
