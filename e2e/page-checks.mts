import { type LocalessRichTextInput, renderRichTextToHtml } from '@localess/richtext';
import { parseMarkdownToRichText } from '@localess/richtext/markdown-parser';

import { firstPost, helloWorldPost, upcomingPost } from './mock-server/fixtures/blog.mts';
import { chart, clientNote, components, newBlock, richTextBlock, teaserCard } from './mock-server/fixtures/components.mts';
import {
  alpha,
  beta,
  blueAsset,
  delta,
  draftOnly,
  edgeCases,
  edgeCasesFields,
  edgeCasesLegacy,
  gamma,
  nested,
  plain,
  readmeAsset,
  redAsset,
  richTextPage,
  targetsFolder,
  translated,
} from './mock-server/fixtures/fields.mts';
import { DRAFT_SUFFIX, home, HOME_TITLES } from './mock-server/fixtures/home.mts';
import { richText } from './mock-server/fixtures/rich-text.mts';
import type { Fields, Level, NestedPage, Page, RichTextPage, Target, TargetRef } from './mock-server/fixtures/schemas.mts';
import { localeNames, space } from './mock-server/fixtures/space.mts';
import type { FixtureAsset, FixtureDocument, FixtureFolder } from './mock-server/types.mts';
import type { Blocks } from './playgrounds.mts';
import { ASSET_BASE, assetLink, richTextVariants } from './rich-text-variants.mts';

/** The locales every page is under. */
export const LOCALES = Object.keys(HOME_TITLES);

/**
 * What the elements marked `data-e2e="<name>"` show, in page order: their `attr` attribute, or the text up to their first
 * child element.
 */
export type Marker = { name: string; attr?: string; values: string[] };

/** The content a page shows: `published`, or `draft`, as a preview deployment reads it with a Preview token. */
export type Version = 'published' | 'draft';

/** The text a page must contain, text it must not, what its marked elements show, and rendered rich text it must hold in full. */
export type PageCheck = {
  path: string;
  version: Version;
  contains: string[];
  excludes?: string[];
  markers?: Marker[];
  richTexts?: string[];
};

/** What a page shows under one locale, in one version. */
type Check = Omit<PageCheck, 'path' | 'version'>;

/** What no page may hold: the fixtures' `javascript:` links and raw HTML as working markup. */
const INJECTIONS = ['href="javascript:', '<script>window.e2eInjected', '<img src="x"'];

/** The HTML of a rich text value, by the reference renderer that is checked against TipTap. */
export function richTextHtml(content: LocalessRichTextInput): string {
  return comparableHtml(renderRichTextToHtml(content, { assetLink }));
}

/** The HTML of a markdown value, parsed into rich text as the playgrounds do. */
export function markdownHtml(source: string): string {
  return richTextHtml(parseMarkdownToRichText(source).doc);
}

/** What a framework adds to the elements of a component (Vue's server, an empty class for none), and Angular's elements around them. */
const FRAMEWORK_ATTRIBUTE = /^(app-|ng|jsaction|class=""$)/;
const FRAMEWORK_TAG = /<\/?(?:app-|ll-)[\w-]+(?:\s[^>]*)?>/g;

/**
 * HTML without what differs between frameworks for one DOM: their comments, elements and attributes, the order of the attributes,
 * `<hr/>` or `<br/>`, and which quotes and `>` a text escapes.
 */
export function comparableHtml(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(FRAMEWORK_TAG, '')
    .replace(/<([a-z][a-z0-9]*)((?:\s+[^\s=<>"/]+(?:="[^"]*")?)+)(?=\s*\/?>)/g, (_, tag: string, attributes: string) => {
      const kept = [...attributes.matchAll(/[^\s=<>"/]+(?:="[^"]*")?/g)].map(([attribute]) => attribute);
      return [`<${tag}`, ...kept.filter(attribute => !FRAMEWORK_ATTRIBUTE.test(attribute)).sort()].join(' ');
    })
    .replace(/<(hr|br|img)([^>]*?)\s*\/>/g, '<$1$2>')
    .replace(/&(quot|apos|gt|#39|#x27);/g, (_, name: string) => ENTITIES[name]);
}

function llId(block: { _id: string }): string {
  return `data-ll-id="${block._id}"`;
}

/** What the `components` page shows for a schema with no component: its name, in the message or the fallback component. */
function named(block: { _schema: string }): string {
  return `>${block._schema}</`;
}

function blockCheck(blocks: Blocks, version: Version): Check {
  const page = dataOf<Page>(components, 'en', version);
  const contains = [llId(page)];
  const excludes = [];
  const missing = [newBlock, ...(blocks.nuxt ? [chart] : [clientNote, chart, richTextBlock])];
  if (blocks.registry === 'folder') {
    contains.push(llId(teaserCard), `>${teaserCard.title}</`);
  } else {
    excludes.push(`>${teaserCard.title}</`);
    missing.push(teaserCard);
  }
  if (blocks.fallback === 'component') {
    contains.push('data-e2e="fallback"', ...missing.map(llId), ...missing.map(named));
    excludes.push('No component for schema');
  } else if (blocks.fallback === 'hidden') {
    excludes.push('data-e2e="fallback"', 'No component for schema', ...missing.map(llId), ...missing.map(named));
  } else {
    contains.push('No component for schema', ...missing.map(llId), ...missing.map(named));
    excludes.push('data-e2e="fallback"');
  }
  if (blocks.nuxt) {
    contains.push(llId(clientNote), llId(richTextBlock), 'data-rich-text-block', '<p>The page rich text.</p>');
    (blocks.nuxt === 'browser' ? contains : excludes).push('data-client-note');
    excludes.push('data-chart');
  }
  return { contains, excludes };
}

export function title(data: FixtureDocument['draft'], locale: string): string {
  const page = (data[locale] ?? data.en) as Page;
  if (!page.title) throw new Error(`The fixture has no title in ${locale}`);
  return page.title;
}

const LINKED: (FixtureDocument | FixtureFolder)[] = [targetsFolder, alpha, beta, gamma, delta, draftOnly];

const ASSETS: FixtureAsset[] = [redAsset, blueAsset, readmeAsset];

/** A document's data of a version in a locale, or in the default locale (en) when it has none in that one. */
function dataOf<T>(document: FixtureDocument, locale: string, version: Version): T {
  const data = document[version]?.[locale] ?? document[version]?.en;
  if (!data) throw new Error(`${document.fullSlug} has no ${version} content`);
  return data as T;
}

function linkedSlug(uri: string): string {
  const item = LINKED.find(candidate => candidate.id === uri);
  if (!item) throw new Error(`No fixture has the id ${uri}`);
  return `/${item.fullSlug}`;
}

function assetName(uri: string): string {
  const asset = ASSETS.find(candidate => candidate.uri === uri);
  if (!asset) throw new Error(`No asset fixture has the id ${uri}`);
  return asset.metadata.name;
}

function referencedTitle(uri: string, locale: string, version: Version): string {
  const document = [alpha, beta, gamma, delta, draftOnly].find(candidate => candidate.id === uri);
  if (!document) throw new Error(`No target fixture has the id ${uri}`);
  return dataOf<Target>(document, locale, version).title;
}

function text(values: Record<string, string[]>): Marker[] {
  return Object.entries(values).map(([name, shown]) => ({ name, values: shown }));
}

type RichTextPart = { type: string; text?: string; attrs?: Record<string, unknown>; marks?: RichTextPart[]; content?: RichTextPart[] };

/** The nodes and marks of `type` in rich texts, in page order, with their text. */
function richTextParts(nodes: RichTextPart[], type: string): { attrs?: Record<string, unknown>; text: string }[] {
  return nodes.flatMap((node, index) => {
    const before = nodes[index - 1]?.marks?.map(mark => JSON.stringify(mark)) ?? [];
    const own = [node, ...(node.marks ?? []).filter(mark => !before.includes(JSON.stringify(mark)))]
      .filter(part => part.type === type)
      .map(part => ({ attrs: part.attrs, text: plainText(node) }));
    return [...own, ...richTextParts(node.content ?? [], type)];
  });
}

function plainText(node: RichTextPart): string {
  return node.text ?? (node.content ?? []).map(plainText).join('');
}

/**
 * What `SiteRichText`, the playgrounds' own overrides, shows for `contents`: links to other sites as `leave-link`, the others as
 * `site-link` (the unsafe one as its text), the language of each code block, and an anchor per heading.
 */
function customRichTextCheck(...contents: RichTextPart[]): Required<Pick<PageCheck, 'contains' | 'markers'>> {
  const hrefs = richTextParts(contents, 'link').map(link => String(link.attrs?.href));
  const isLeaving = (href: string) => href.startsWith('https://example.com/');
  const languages = richTextParts(contents, 'codeBlock').flatMap(block => block.attrs?.language ?? []);
  const headings = richTextParts(contents, 'heading');
  return {
    contains: [
      ...headings.map(heading => `id="${heading.text.toLowerCase().replaceAll(' ', '-')}"`),
      ...(headings.length > 0 ? ['class="text-teal-600 dark:text-teal-400"'] : []),
      ...(richTextParts(contents, 'blockquote').length > 0 ? ['<blockquote class="border-teal-500"'] : []),
    ],
    markers: [
      { name: 'leave-link', attr: 'href', values: hrefs.filter(isLeaving) },
      { name: 'site-link', attr: 'href', values: hrefs.filter(href => /^(https:|\/)/.test(href) && !isLeaving(href)) },
      { name: 'code-language', values: languages.map(String) },
    ],
  };
}

/** `fields/plain` and `fields/translated`: every field kind, rendered by one component for `fieldsplain` and `fieldsi18n`. */
function fieldsCheck(document: FixtureDocument, locale: string, version: Version): Check {
  const data = dataOf<Fields>(document, locale, version);
  const blocks = [data.block, ...data.blocks];
  return {
    contains: [llId(data), ...blocks.map(llId)],
    richTexts: [richTextHtml(data.richtext), markdownHtml(data.markdown)],
    markers: [
      ...text({
        text: [data.text],
        textarea: [data.textarea],
        number: [String(data.number)],
        color: [data.color],
        date: [data.date],
        datetime: [data.datetime],
        boolean: [String(data.boolean)],
        option: [data.option],
        options: [data.options.join(', ')],
        reference: [referencedTitle(data.reference.uri, locale, version)],
        references: data.references.map(reference => referencedTitle(reference.uri, locale, version)),
        'asset-name': [assetName(data.asset.uri)],
        assets: data.assets.map(asset => assetName(asset.uri)),
        locale: [locale],
        card: blocks.map(block => block.title),
        'card-locale': blocks.map(() => locale),
      }),
      { name: 'link', attr: 'href', values: [data.link.type === 'url' ? data.link.uri : `/${locale}${linkedSlug(data.link.uri)}`] },
      { name: 'asset', attr: 'src', values: [`${ASSET_BASE}${data.asset.uri}`] },
    ],
  };
}

/** `rich-text`: a rich text and a markdown, in every way the playgrounds render them. */
function richTextPageCheck(locale: string, version: Version): Check {
  const data = dataOf<RichTextPage>(richTextPage, locale, version);
  const site = customRichTextCheck(data.richtext as RichTextPart, parseMarkdownToRichText(data.markdown).doc as RichTextPart);
  return {
    contains: [llId(data), ...site.contains],
    richTexts: Object.values(richTextVariants(data)).map(comparableHtml),
    markers: [
      {
        name: 'variant',
        values: ['Default elements', 'Every element replaced', 'Every element with attributes', 'Text replaced', "This site's overrides"],
      },
      ...site.markers,
    ],
  };
}

/** `nested`: a root schema and five levels of blocks, each in the previous one's `child`. */
function nestedCheck(locale: string, version: Version): Check {
  const page = dataOf<NestedPage>(nested, locale, version);
  const levels: (NestedPage | Level)[] = [page];
  for (let level: Level | undefined = page.child; level; level = level.child) levels.push(level);
  return { contains: levels.map(llId), markers: text({ level: levels.map(level => level.title) }) };
}

/** `targets/*`: a title, and for `targets/delta` the title of the document it references. */
function targetCheck(document: FixtureDocument, locale: string, version: Version): Check {
  const data = dataOf<Target | TargetRef>(document, locale, version);
  const reference = 'reference' in data ? [referencedTitle(data.reference.uri, locale, version)] : [];
  return { contains: [llId(data)], markers: text({ target: [data.title], 'target-reference': reference }) };
}

/**
 * `fields/edge-cases` and `fields/edge-cases-legacy`: the platform's rules for a link, reference or asset field the CDN
 * has nothing to resolve for, written out rather than derived. An empty link is `#`, left out or of either type, a
 * content link to a document the read has no link for is `/not-found` (under the page's locale, as every content link is):
 * one that was deleted, and in a published read one that was never published. A folder is a link like a document, an
 * empty asset field has the URL `''`, and a reference resolves one level deep: Delta, not the Gamma that Delta
 * references.
 */
function edgeCasesCheck(document: FixtureDocument, locale: string, version: Version): Check {
  const deltaTitle = referencedTitle(delta.id, locale, version);
  return {
    contains: [llId(dataOf<{ _id: string }>(document, locale, version))],
    markers: [
      { name: 'emptyLink', attr: 'href', values: ['#'] },
      { name: 'emptyContentLink', attr: 'href', values: ['#'] },
      { name: 'folderLink', attr: 'href', values: [`/${locale}/targets`] },
      { name: 'unpublishedLink', attr: 'href', values: [`/${locale}${version === 'draft' ? linkedSlug(draftOnly.id) : '/not-found'}`] },
      { name: 'deletedLink', attr: 'href', values: [`/${locale}/not-found`] },
      { name: 'emptyAsset', attr: 'data-url', values: [''] },
      { name: 'deletedAsset', attr: 'data-url', values: [`${ASSET_BASE}${edgeCasesFields.deletedAsset.uri}`] },
      ...text({
        emptyReference: ['none'],
        unpublishedReference: [version === 'draft' ? referencedTitle(draftOnly.id, locale, version) : 'none'],
        deletedReference: ['none'],
        nestedReference: [deltaTitle],
        emptyAsset: ['none'],
        deletedAsset: ['none'],
        target: [deltaTitle],
        'target-reference': ['none'],
      }),
    ],
  };
}

/** The header's link to each locale, named in the page's locale from the space's translations. */
function headerMarkers(locale: string, version: Version): Marker[] {
  const suffix = version === 'draft' ? DRAFT_SUFFIX : '';
  return Object.entries(localeNames[locale]).map(([id, name]) => ({ name: `locale-${id}`, values: [name + suffix] }));
}

/**
 * Every page of the fixtures, under every locale, and what it must show, whichever way a playground renders it: the harness
 * checks the HTML its build prerendered or its server answers, the browser tests what a browser-only app renders.
 * `draft` is what a preview deployment shows: the drafts, and the documents never published.
 */
export function pageChecks(blocks: Blocks, version: Version = 'published'): PageCheck[] {
  const checks: Omit<PageCheck, 'version'>[] = [];
  const targets = [alpha, beta, gamma, delta, ...(version === 'draft' ? [draftOnly] : [])];
  for (const locale of LOCALES) {
    const prefix = `${locale}/`;
    const homeCheck: Check = {
      contains: [title(home[version] ?? {}, locale), 'data-ll-id="e2e-home-page"'],
      richTexts: [richTextHtml(richText)],
    };
    checks.push(
      { path: locale, ...homeCheck },
      { path: `${prefix}home`, ...homeCheck },
      { path: `${prefix}blog/hello-world`, contains: [title(helloWorldPost[version] ?? {}, locale)] },
      { path: `${prefix}blog/archive/first-post`, contains: [title(firstPost[version] ?? {}, locale)] },
      { path: `${prefix}${components.fullSlug}`, ...blockCheck(blocks, version) },
      { path: `${prefix}${plain.fullSlug}`, ...fieldsCheck(plain, locale, version) },
      { path: `${prefix}${translated.fullSlug}`, ...fieldsCheck(translated, locale, version) },
      { path: `${prefix}${nested.fullSlug}`, ...nestedCheck(locale, version) },
      { path: `${prefix}${richTextPage.fullSlug}`, ...richTextPageCheck(locale, version) },
      { path: `${prefix}${edgeCases.fullSlug}`, ...edgeCasesCheck(edgeCases, locale, version) },
      { path: `${prefix}${edgeCasesLegacy.fullSlug}`, ...edgeCasesCheck(edgeCasesLegacy, locale, version) },
      ...targets.map(target => ({ path: `${prefix}${target.fullSlug}`, ...targetCheck(target, locale, version) }))
    );
    if (version === 'draft') checks.push({ path: `${prefix}${upcomingPost.fullSlug}`, contains: [title(upcomingPost.draft, locale)] });
  }
  return checks.map(check => ({
    ...check,
    version,
    markers: [...(check.markers ?? []), ...headerMarkers(check.path.split('/')[0], version)],
  }));
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", '#x27': "'" };

function decode(value: string): string {
  return value.replace(/&(amp|lt|gt|quot|apos|#39|#x27);/g, (_, name: string) => ENTITIES[name]);
}

function markerValues(html: string, marker: Marker): string[] {
  const values: string[] = [];
  const tags = new RegExp(`<[a-zA-Z][^>]*\\sdata-e2e="${marker.name}"[^>]*>([^<]*)`, 'g');
  for (const [tag, content] of html.matchAll(tags)) {
    if (!marker.attr) {
      values.push(decode(content.trim()));
      continue;
    }
    const value = tag.match(new RegExp(`\\s${marker.attr}(?:="([^"]*)")?(?=[\\s/>])`));
    values.push(value ? decode(value[1] ?? '') : `(no ${marker.attr})`);
  }
  return values;
}

const DRAFT_TEXTS = [DRAFT_SUFFIX.trim(), title(upcomingPost.draft, 'en')];

/** Where the page stops matching a rendered rich text, or `undefined` when it holds all of it. */
function richTextDifference(html: string, expected: string): string | undefined {
  if (html.includes(expected)) return undefined;
  let matched = 0;
  while (matched < expected.length && html.includes(expected.slice(0, matched + 1))) matched++;
  const start = expected.slice(0, matched);
  const shown = html.slice(html.indexOf(start) + matched).slice(0, 80);
  return `rich text differs after ${JSON.stringify(start.slice(-60))}: shows ${JSON.stringify(shown)}, expected ${JSON.stringify(expected.slice(matched, matched + 80))}`;
}

/** What is wrong with the HTML of a checked page: from a file, a server, or a browser's DOM. */
export function contentProblems(check: PageCheck, html: string, transferState: boolean): string[] {
  const problems: string[] = [];
  for (const text of check.contains) {
    if (!html.includes(text)) problems.push(`${check.path}: missing ${JSON.stringify(text)}`);
  }
  const comparable = check.richTexts ? comparableHtml(html) : '';
  for (const expected of check.richTexts ?? []) {
    const difference = richTextDifference(comparable, expected);
    if (difference) problems.push(`${check.path}: ${difference}`);
  }
  for (const text of INJECTIONS) {
    if (html.includes(text)) problems.push(`${check.path}: contains the markup ${JSON.stringify(text)}`);
  }
  for (const text of check.version === 'published' ? DRAFT_TEXTS : []) {
    if (html.includes(text)) problems.push(`${check.path}: contains draft content ${JSON.stringify(text)}`);
  }
  for (const text of check.excludes ?? []) {
    if (html.includes(text)) problems.push(`${check.path}: contains ${JSON.stringify(text)}`);
  }
  for (const marker of check.markers ?? []) {
    const shown = markerValues(html, marker);
    if (JSON.stringify(shown) !== JSON.stringify(marker.values)) {
      const what = marker.attr ? `${marker.name} ${marker.attr}` : marker.name;
      problems.push(`${check.path}: ${what} shows ${JSON.stringify(shown)}, expected ${JSON.stringify(marker.values)}`);
    }
  }
  if (transferState) {
    const locale = check.path.split('/')[0];
    const state = html.match(/<script id="ng-state"[^>]*>([^<]*)<\/script>/)?.[1] ?? '{}';
    const keys = Object.keys(JSON.parse(state)).filter(key => key.startsWith('ll:["translations"'));
    const expected = `ll:["translations","${locale}",[]]`;
    if (!keys.includes(expected)) {
      problems.push(`${check.path}: the ${locale} translations are not in TransferState, so the browser fetches them again`);
    }
    const others = keys.filter(key => key !== expected);
    if (others.length > 0) problems.push(`${check.path}: TransferState also holds ${others.join(', ')}, which the page does not use`);
  }
  return problems;
}

/** The path of a document never published: a page of the drafts, and a missing one of the published content. */
const UPCOMING_PATH = `${space.defaultLocale}/${upcomingPost.fullSlug}`;

/** Paths with no page: no locale, an unknown slug, a document never published. */
export const MISSING_PATHS = ['home', helloWorldPost.fullSlug, plain.fullSlug, `${space.defaultLocale}/does-not-exist`, UPCOMING_PATH];

/** The paths with no page in a preview deployment, which shows the documents never published. */
export const MISSING_DRAFT_PATHS = MISSING_PATHS.filter(path => path !== UPCOMING_PATH);
