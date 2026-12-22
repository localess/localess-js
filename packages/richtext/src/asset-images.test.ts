import type { ContentAsset, ContentRichText } from '@localess/model';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { LocalessRichTextDocument, LocalessRichTextRenderers } from './model.js';
import { renderRichTextToHtml } from './render-html.js';
import { richTextAssetLink as assetLink } from './test-utils/fixtures.js';
import { buildRichTextTree } from './tree.js';

const asset: ContentAsset = { kind: 'asset', uri: 'one' };
const image = (attrs: object): any => ({ type: 'paragraph', content: [{ type: 'image', attrs }] });
const src = 'https://localess.test/assets/one';

describe('images of an asset', () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('are part of the strict and the loose document types', () => {
    const strict: LocalessRichTextDocument = { type: 'doc', content: [{ type: 'image', attrs: { asset, alt: 'A' } }] };
    const loose: ContentRichText = strict;
    expect(renderRichTextToHtml(loose, { assetLink })).toBe(`<img src="${src}" alt="A">`);
  });

  it('render as their alt text without an address, with one warning per call', () => {
    const input = [image({ asset, alt: 'One' }), image({ asset, alt: 'Two' })];
    expect(renderRichTextToHtml(input)).toBe('<p>One</p><p>Two</p>');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('assetLink');
    expect(renderRichTextToHtml(input, { assetLink: () => '' })).toBe('<p>One</p><p>Two</p>');
    expect(buildRichTextTree(input[0])).toEqual([{ kind: 'element', tag: 'p', attrs: {}, children: [{ kind: 'text', text: 'One' }] }]);
    expect(warn).toHaveBeenCalledTimes(3);
  });

  it('do not warn in production, for a src to fall back to, or for an empty asset', () => {
    renderRichTextToHtml(image({ asset, src: '/a.png' }));
    renderRichTextToHtml(image({ asset: { kind: 'asset', uri: '' } }), { assetLink });
    vi.stubEnv('NODE_ENV', 'production');
    renderRichTextToHtml(image({ asset }));
    expect(warn).not.toHaveBeenCalled();
  });

  it('render as their alt text when the address is not allowed', () => {
    expect(renderRichTextToHtml(image({ asset, alt: 'A' }), { assetLink: () => 'javascript:alert(1)' })).toBe('<p>A</p>');
  });

  it('do not change the document', () => {
    const input = image({ asset, alt: 'A' });
    const before = structuredClone(input);
    renderRichTextToHtml(input, { assetLink });
    buildRichTextTree(input, { assetLink });
    expect(input).toEqual(before);
  });

  it('give a component, a renderer and an attributes function the asset with the src', () => {
    const input = image({ asset, alt: 'A' });
    const [paragraph] = buildRichTextTree(input, { components: { image: 'Img' }, assetLink }) as any[];
    expect(paragraph.children).toEqual([{ kind: 'component', component: 'Img', props: { src, alt: 'A', asset }, children: [] }]);

    const renderers: LocalessRichTextRenderers<string> = { image: ({ attrs }) => `[${attrs?.src} ${attrs?.asset?.uri}]` };
    expect(renderRichTextToHtml(input, { renderers, assetLink })).toBe(`<p>[${src} one]</p>`);

    const attributes = { image: ({ asset }: { asset?: ContentAsset }) => ({ srcset: `${asset?.uri}?w=400 400w` }) };
    expect(renderRichTextToHtml(input, { attributes, assetLink })).toBe(`<p><img src="${src}" alt="A" srcset="one?w=400 400w"></p>`);
  });

  it('keep their address when a renderer renders its content again', () => {
    const input: any = { type: 'blockquote', content: [image({ asset, alt: 'A' })] };
    const renderers: LocalessRichTextRenderers<string> = {
      blockquote: ({ content, context }) => `<aside>${renderRichTextToHtml(content as any, context)}</aside>`,
    };
    expect(renderRichTextToHtml(input, { renderers, assetLink })).toBe(`<aside><p><img src="${src}" alt="A"></p></aside>`);
  });
});
