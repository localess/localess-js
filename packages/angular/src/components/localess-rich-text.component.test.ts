import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, signal, TemplateRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MARK_RENDER_MAP, NODE_RENDER_MAP } from '@localess/richtext';
import {
  richTextAssetFixtures,
  richTextAssetLink,
  richTextAttributesFixtures,
  richTextFixtures,
  richTextMarkdownAttributesFixtures,
  richTextMarkdownFixtures,
} from '@localess/richtext/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { provideLocaless } from '../localess.providers';
import { LocalessRichText } from './localess-rich-text.component';

@Component({
  selector: 'a[test-rich-link]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  template: '<ng-container [ngTemplateOutlet]="children()" />',
  host: { '[attr.href]': 'href()', '[attr.data-asked]': 'asked()', '(click)': 'asked.set(true)' },
})
class RichLink {
  href = input.required<string>();
  children = input.required<TemplateRef<unknown>>();
  asked = signal(false);
}

/** Shows every input it was given, and whether it has children. */
@Component({
  selector: 'test-rich-node',
  imports: [NgTemplateOutlet],
  template: '<ng-container [ngTemplateOutlet]="children()" />',
  host: { '[attr.data-inputs]': 'json()' },
})
class RichNode {
  level = input<number>();
  language = input<string>();
  text = input<string>();
  marks = input<unknown>();
  attrs = input<unknown>();
  children = input.required<TemplateRef<unknown>>();
  json = () =>
    JSON.stringify({ level: this.level(), language: this.language(), text: this.text(), marks: this.marks(), attrs: this.attrs() });
}

@Component({
  selector: 'img[test-rich-image]',
  template: '',
  host: { '[attr.src]': 'src()', '[attr.alt]': 'alt()', '[attr.title]': 'title()', loading: 'lazy' },
})
class RichImage {
  src = input.required<string>();
  alt = input.required<string>();
  title = input<string>();
}

@Component({
  selector: 'td[test-rich-cell]',
  imports: [NgTemplateOutlet],
  template: '<ng-container [ngTemplateOutlet]="children()" />',
  host: { '[attr.colspan]': 'colspan()', '[attr.rowspan]': 'rowspan()', '[class]': 'align()' },
})
class RichCell {
  colspan = input<number>();
  rowspan = input<number>();
  align = input<string>();
  children = input.required<TemplateRef<unknown>>();
}

@Component({ selector: 'test-rich-rule', template: 'rule' })
class RichRule {}

@Component({
  imports: [LocalessRichText],
  template: '<ll-rich-text [content]="doc()" [components]="components()" [attributes]="attributes()" [assetLink]="assetLink()" />',
})
class HostComponent {
  assetLink = signal<any>(undefined);
  attributes = signal<any>(undefined);
  components = signal<any>(undefined);
  doc = signal<any>({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] }] });
}

function setup(doc: unknown, options: { components?: unknown; attributes?: unknown; assetLink?: unknown } = {}) {
  const fixture = TestBed.createComponent(HostComponent);
  fixture.componentInstance.doc.set(doc);
  fixture.componentInstance.components.set(options.components);
  fixture.componentInstance.attributes.set(options.attributes);
  fixture.componentInstance.assetLink.set(options.assetLink);
  fixture.detectChanges();
  const host: HTMLElement = fixture.nativeElement.querySelector('ll-rich-text');
  return { fixture, host, html: () => host.innerHTML.replace(/<!--[\s\S]*?-->/g, '') };
}

function domHtml(html: string): string {
  const reference = document.createElement('div');
  reference.innerHTML = html;
  return reference.innerHTML;
}

const text = (value: string, ...marks: any[]): any => ({ type: 'text', text: value, ...(marks.length > 0 ? { marks } : {}) });
const p = (...content: any[]): any => ({ type: 'paragraph', content });
const link = (href: string): any => ({ type: 'link', attrs: { href, target: '_blank' } });

describe('LocalessRichText component', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [HostComponent] }));
  afterEach(() => vi.restoreAllMocks());

  for (const { title, input: content, expected } of [...richTextFixtures, ...richTextMarkdownFixtures]) {
    it(title, () => expect(setup(content).html()).toBe(domHtml(expected)));
  }

  for (const { title, input: content, attributes, expected } of [...richTextAttributesFixtures, ...richTextMarkdownAttributesFixtures]) {
    it(title, () => expect(setup(content, { attributes }).html()).toBe(domHtml(expected)));
  }

  it('re-renders when content changes', () => {
    const { fixture, html } = setup(p(text('One')));
    fixture.componentInstance.doc.set(p(text('Two')));
    fixture.detectChanges();
    expect(html()).toBe('<p>Two</p>');
  });

  it('replaces a mark at every depth, with inputs and its children', () => {
    const list = {
      type: 'bulletList',
      content: [{ type: 'listItem', content: [p(text('a ', link('/a')), text('b', link('/a'), { type: 'bold' }))] }],
    };
    expect(setup(list, { components: { link: RichLink } }).html()).toBe(
      '<ul><li><p><a test-rich-link="" href="/a" data-asked="false">a <strong>b</strong></a></p></li></ul>'
    );
  });

  it('keeps the state of a component when the content around and inside it changes', () => {
    const { fixture, host } = setup(p(text('One '), text('a', link('/a'))), { components: { link: RichLink } });
    const anchor = host.querySelector('a')!;
    anchor.click();
    fixture.componentInstance.doc.set(p(text('Two '), text('b', link('/b'))));
    fixture.detectChanges();
    expect(host.textContent).toBe('Two b');
    expect(host.querySelector('a')).toBe(anchor);
    expect([anchor.dataset['asked'], anchor.getAttribute('href')]).toEqual(['true', '/b']);
  });

  const shown = (host: HTMLElement) =>
    [...host.querySelectorAll('test-rich-node')].map(el => [JSON.parse(el.getAttribute('data-inputs')!), el.textContent]);

  it('gives a heading its level and text, and uses the component of a level first', () => {
    const headings = [1, 2].map(level => ({ type: 'heading', attrs: { level }, content: [text('T')] }));
    const { host } = setup(headings, { components: { heading: RichNode, h1: RichRule } });
    expect(shown(host)).toEqual([[{ level: 2, text: 'T' }, 'T']]);
    expect(host.querySelector('test-rich-rule')).not.toBeNull();
  });

  it('gives a code block its language and code, and unsets an input that the content no longer has', () => {
    const code = (attrs: object) => ({ type: 'codeBlock', attrs, content: [text('a\n  b')] });
    const { fixture, host } = setup(code({ language: 'js' }), { components: { codeBlock: RichNode } });
    expect(shown(host)).toEqual([[{ language: 'js', text: 'a\n  b' }, 'a\n  b']]);
    const element = host.querySelector('test-rich-node');
    fixture.componentInstance.doc.set(code({ language: null }));
    fixture.detectChanges();
    expect(shown(host)).toEqual([[{ text: 'a\n  b' }, 'a\n  b']]);
    expect(host.querySelector('test-rich-node')).toBe(element);
  });

  it('gives a text component the marks, and a type the model does not have its stored attributes', () => {
    const { host } = setup([p(text('a', { type: 'bold' })), { type: 'video', attrs: { src: 'v.mp4' } }], {
      components: { text: RichNode, video: RichNode },
    });
    expect(shown(host)).toEqual([
      [{ text: 'a', marks: [{ type: 'bold' }] }, 'a'],
      [{ attrs: { src: 'v.mp4' } }, ''],
    ]);
  });

  it('gives an image and a table cell their inputs, inside a link too', () => {
    const image = { type: 'image', attrs: { src: '/a.png', alt: null, title: 'T' }, marks: [link('/a')] };
    const cell = { type: 'tableCell', attrs: { colspan: 2, rowspan: 1, align: 'right' }, content: [p(text('go ', link('/a')), image)] };
    const table = { type: 'table', content: [{ type: 'tableRow', content: [cell] }] };
    expect(setup(table, { components: { link: RichLink, image: RichImage, tableCell: RichCell } }).html()).toBe(
      '<table><tbody><tr><td test-rich-cell="" colspan="2" class="right"><a test-rich-link="" href="/a" data-asked="false">go ' +
        '<img loading="lazy" test-rich-image="" src="/a.png" alt="" title="T"></a></td></tr></tbody></table>'
    );
  });

  it('keeps an image element when its attributes change', () => {
    const image = (src: string) => p({ type: 'image', attrs: { src, alt: 'A' } }, { type: 'hardBreak' }, text('x'));
    const { fixture, host, html } = setup(image('/a.png'));
    const element = host.querySelector('img');
    fixture.componentInstance.doc.set(image('/b.png'));
    fixture.detectChanges();
    expect(html()).toBe('<p><img src="/b.png" alt="A"><br>x</p>');
    expect(host.querySelector('img')).toBe(element);
  });

  it('leaves out what a component does not declare', () => {
    expect(setup({ type: 'orderedList', attrs: { start: 3 } }, { components: { orderedList: RichRule } }).host.textContent).toBe('rule');
  });

  it('renders a link without a usable URL as its text', () => {
    expect(setup(p(text('a', link('javascript:alert(1)'))), { components: { link: RichLink } }).html()).toBe('<p>a</p>');
  });

  it('swaps the component when `components` changes, and follows added, removed and changed nodes', () => {
    const { fixture, html } = setup([p(text('a')), { type: 'horizontalRule' }]);
    fixture.componentInstance.components.set({ horizontalRule: RichRule });
    fixture.detectChanges();
    expect(html()).toBe('<p>a</p><test-rich-rule>rule</test-rich-rule>');
    fixture.componentInstance.doc.set([{ type: 'blockquote', content: [p(text('b'))] }]);
    fixture.detectChanges();
    expect(html()).toBe('<blockquote><p>b</p></blockquote>');
    fixture.componentInstance.doc.set([p(text('c')), p(text('d', { type: 'bold' })), p()]);
    fixture.detectChanges();
    expect(html()).toBe('<p>c</p><p><strong>d</strong></p><p></p>');
  });

  it('removes an attribute that is gone', () => {
    const { fixture, html } = setup(p(text('a')), { attributes: { paragraph: { class: 'x', id: 'i' } } });
    fixture.componentInstance.attributes.set({ paragraph: { class: 'y' } });
    fixture.detectChanges();
    expect(html()).toBe('<p class="y">a</p>');
  });

  it('has a template for every tag the render maps use', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const nodes = Object.keys(NODE_RENDER_MAP).filter(type => type !== 'text' && type !== 'heading');
    const headings = [1, 2, 3, 4, 5, 6].map(level => ({ type: 'heading', attrs: { level } }));
    const marks = Object.keys(MARK_RENDER_MAP).map(type => text(type, { type, attrs: { href: '/a' } }));
    setup([...nodes.map(type => ({ type })), ...headings, p(...marks)]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('renders the content of an element with no template, and warns once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    NODE_RENDER_MAP['details'] = { tag: 'details', content: true };
    try {
      const details = { type: 'details', content: [p(text('cell'))] };
      expect(setup([details, details]).html()).toBe('<p>cell</p><p>cell</p>');
      expect(warn).toHaveBeenCalledTimes(1);
    } finally {
      delete NODE_RENDER_MAP['details'];
    }
  });
});

describe('LocalessRichText images of an asset', () => {
  const content = { type: 'image', attrs: { asset: { kind: 'asset', uri: 'one' }, alt: 'One' } };

  afterEach(() => vi.restoreAllMocks());

  for (const { title, input, expected } of richTextAssetFixtures) {
    it(title, () => expect(setup(input, { assetLink: richTextAssetLink }).html()).toBe(domHtml(expected)));
  }

  it('get their address in the space of provideLocaless', () => {
    TestBed.configureTestingModule({
      providers: [provideLocaless({ origin: 'https://cms.example.com', spaceId: 'space-1', token: 'pub_token123' })],
    });
    expect(setup(content).html()).toBe('<img src="https://cms.example.com/api/cdn/v1/spaces/space-1/assets/one" alt="One">');
  });

  it('render as their alt text without provideLocaless', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(setup(content).html()).toBe('<p>One</p>');
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
