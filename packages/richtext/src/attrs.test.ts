import { describe, expect, it } from 'vitest';

import { componentProps, processAttrs, sanitizeElement } from './attrs.js';

describe('processAttrs', () => {
  it('returns {} for undefined attrs and for heading (level is consumed by the tag)', () => {
    expect(processAttrs('paragraph', undefined)).toEqual({});
    expect(processAttrs('heading', { level: 2 })).toEqual({});
  });
  it('omits orderedList start when 1 or absent, emits otherwise', () => {
    expect(processAttrs('orderedList', { start: 1 })).toEqual({});
    expect(processAttrs('orderedList', {})).toEqual({});
    expect(processAttrs('orderedList', { start: 3 })).toEqual({ start: 3 });
  });
  it('maps codeBlock language to a language- class and omits null language', () => {
    expect(processAttrs('codeBlock', { language: 'js' })).toEqual({ class: 'language-js' });
    expect(processAttrs('codeBlock', { language: null })).toEqual({});
  });
  it('emits link attrs in target, rel, href, class order (TipTap parity) and drops null values', () => {
    const out = processAttrs('link', {
      href: 'https://x.com',
      target: '_blank',
      rel: 'noopener noreferrer nofollow',
      class: null,
    });
    expect(Object.keys(out)).toEqual(['target', 'rel', 'href']);
    expect(out.href).toBe('https://x.com');
  });
  it('sanitizes link href, keeping the attribute as empty string when stripped', () => {
    expect(processAttrs('link', { href: 'javascript:alert(1)' })).toEqual({ href: '' });
  });
  it('applies the attrMap renames', () => {
    expect(processAttrs('codeBlock', { language: 'ts' }, { attrMap: { class: 'className' } })).toEqual({
      className: 'language-ts',
    });
  });
});

describe('sanitizeElement', () => {
  it('returns a link copy with a sanitized href, leaving the input untouched', () => {
    const mark = { type: 'link', attrs: { href: 'java\tscript:alert(1)', target: '_blank' } };
    expect(sanitizeElement(mark)).toEqual({ type: 'link', attrs: { href: '', target: '_blank' } });
    expect(mark.attrs.href).toBe('java\tscript:alert(1)');
  });
  it('keeps allowlisted hrefs', () => {
    expect(sanitizeElement({ type: 'link', attrs: { href: 'https://x.com' } }).attrs?.href).toBe('https://x.com');
  });
  it('returns non-link elements and links without an href as-is', () => {
    const bold = { type: 'bold' };
    const noHref = { type: 'link', attrs: { href: null } };
    const custom = { type: 'button', attrs: { href: 'javascript:alert(1)' } };
    expect(sanitizeElement(bold)).toBe(bold);
    expect(sanitizeElement(noHref)).toBe(noHref);
    expect(sanitizeElement(custom)).toBe(custom);
  });
  it('checks the links of a text node, dropping the ones it blocks', () => {
    const text = {
      type: 'text',
      marks: [{ type: 'bold' }, { type: 'link', attrs: { href: 'javascript:alert(1)' } }, { type: 'link', attrs: { href: ' /a ' } }],
    };
    expect(sanitizeElement(text).marks).toEqual([{ type: 'bold' }, { type: 'link', attrs: { href: '/a' } }]);
  });
});

describe('componentProps', () => {
  it('gives a link its set attributes only, renamed by attrMap', () => {
    const link = { type: 'link', attrs: { href: ' /a ', target: null, rel: 'nofollow', class: 'c', onclick: 'x' } };
    expect(componentProps(link)).toEqual({ href: '/a', rel: 'nofollow', class: 'c' });
    expect(componentProps(link, { attrMap: { class: 'className' } })).toEqual({ href: '/a', rel: 'nofollow', className: 'c' });
  });
  it('gives a heading its level, the default one when it is invalid, and its plain text', () => {
    const content = [
      { type: 'text', text: 'Hello ' },
      { type: 'text', text: 'world', marks: [{ type: 'bold' }] },
    ];
    expect(componentProps({ type: 'heading', attrs: { level: 2 }, content })).toEqual({ level: 2, text: 'Hello world' });
    expect(componentProps({ type: 'heading', attrs: { level: 9 } })).toEqual({ level: 1, text: '' });
  });
  it('gives a code block its language and code', () => {
    const content = [{ type: 'text', text: 'a < b' }];
    expect(componentProps({ type: 'codeBlock', attrs: { language: 'js' }, content })).toEqual({ language: 'js', text: 'a < b' });
    expect(componentProps({ type: 'codeBlock', attrs: { language: null }, content })).toEqual({ text: 'a < b' });
  });
  it('gives a text node its text and checked marks', () => {
    expect(componentProps({ type: 'text', text: 'a' })).toEqual({ text: 'a' });
    expect(componentProps({ type: 'text' })).toEqual({ text: '' });
    const marks = [{ type: 'link', attrs: { href: 'data:x' } }, { type: 'code' }];
    expect(componentProps({ type: 'text', text: 'a', marks })).toEqual({ text: 'a', marks: [{ type: 'code' }] });
  });
  it('drops attributes a known type does not have', () => {
    expect(componentProps({ type: 'paragraph', attrs: { dangerouslySetInnerHTML: { __html: 'x' } } })).toEqual({});
    expect(componentProps({ type: 'orderedList', attrs: { start: 1, type: 'a' } })).toEqual({});
  });
  it('gives an unknown type its attributes as one object, never as props', () => {
    expect(componentProps({ type: 'video', attrs: { src: '/a.mp4' } })).toEqual({ attrs: { src: '/a.mp4' } });
    expect(componentProps({ type: 'video' })).toEqual({});
  });
  it('gives an image its checked src and always an alt', () => {
    const attrs = { src: 'java\tscript:x', alt: 'A', title: 'T', width: 10, onerror: 'x' };
    expect(componentProps({ type: 'image', attrs })).toEqual({ src: '', alt: 'A', title: 'T' });
    expect(componentProps({ type: 'image', attrs: { src: '/a.png', alt: null, title: null } })).toEqual({ src: '/a.png', alt: '' });
  });
  it('gives a cell its alignment, and its spans when over one', () => {
    const attrs = { align: 'right', colspan: 2, rowspan: 1, colwidth: [100] };
    expect(componentProps({ type: 'tableCell', attrs })).toEqual({ align: 'right', colspan: 2 });
    expect(componentProps({ type: 'tableHeader', attrs: { align: 'x"y', colspan: 'x', rowspan: null } })).toEqual({});
  });
  it('reads a line break in a heading as a space', () => {
    const content = [{ type: 'text', text: 'a' }, { type: 'hardBreak' }, { type: 'text', text: 'b' }];
    expect(componentProps({ type: 'heading', attrs: { level: 1 }, content })).toEqual({ level: 1, text: 'a b' });
  });
});
