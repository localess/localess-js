import type { ContentAsset, ContentLink, ContentReference, ContentRichText } from '@localess/model';

/** The `Button` schema every playground renders. */
export type Button = {
  _id: string;
  _schema: 'Button';
  label: string;
  type: 'primary' | 'secondary';
};

/**
 * A block of a `Page`'s `blocks` field, which takes any schema: what the Localess CLI generates for a field with no
 * allowed schemas set.
 */
export type Block = { _id: string; _schema: string };

/** `teaser-card`: a schema id that is not a type name, served by the component files named `TeaserCard`. */
export type TeaserCard = Block & { _schema: 'teaser-card'; title: string; text: string };

/**
 * The `Page` schema every playground renders (`title`, `description`, `buttons`, `blocks`, `content`), with the field kinds the
 * playgrounds don't use yet, so the client's `resolveLink`, `resolveReference` and `resolveAsset` have something to fill.
 */
export type Page = {
  _id: string;
  _schema: 'Page';
  title?: string;
  description?: string;
  buttons?: Button[];
  blocks?: Block[];
  content?: ContentRichText;
  hero?: ContentAsset;
  cta?: ContentLink;
  website?: ContentLink;
  related?: ContentReference;
};

/** `card` (a translatable `title`) and `cardplain` (not translatable): the blocks of the field-kind schemas. */
export type Card = Block & { _schema: 'card' | 'cardplain'; title: string };

/**
 * `fieldsplain` and `fieldsi18n`, the root schemas of the platform's "Contents (all fields)" test template: one field of
 * every kind. In `fieldsi18n` every field but the references and blocks is translatable.
 */
export type Fields = Block & {
  _schema: 'fieldsplain' | 'fieldsi18n';
  text: string;
  textarea: string;
  richtext: ContentRichText;
  markdown: string;
  number: number;
  color: string;
  date: string;
  datetime: string;
  boolean: boolean;
  option: string;
  options: string[];
  link: ContentLink;
  reference: ContentReference;
  references: ContentReference[];
  asset: ContentAsset;
  assets: ContentAsset[];
  block: Card;
  blocks: Card[];
};

/** `rich-text-page`: a rich text and a markdown, which its page renders in every way the playgrounds show. */
export type RichTextPage = Block & { _schema: 'rich-text-page'; richtext: ContentRichText; markdown: string };

/** `level1` … `level5`: a block holding the next level in its `child` field. */
export type Level = Block & { _schema: `level${1 | 2 | 3 | 4 | 5}`; title: string; child?: Level };

/** `nestedpage`: a root schema whose `child` nests five levels deep. */
export type NestedPage = Block & { _schema: 'nestedpage'; title: string; child: Level };

/** `target`: what the field-kind documents link to and reference. */
export type Target = Block & { _schema: 'target'; title: string };

/** `targetref`: a target that references another document, which a reference to it does not resolve. */
export type TargetRef = Block & { _schema: 'targetref'; title: string; reference: ContentReference };

/**
 * A link, reference or asset field left empty, as Localess served it before it began to leave such a field out: its
 * kind, and a `uri` that is `null` (picked, then cleared) or missing (never touched).
 */
export type EmptyPointer<T extends ContentLink | ContentReference | ContentAsset> = Omit<T, 'uri'> & { uri?: null };

/**
 * `edgecases`: links, references and assets that point nowhere, or somewhere the CDN does not resolve. The `empty*`
 * fields are left out of what Localess serves now, and hold an {@link EmptyPointer} in a document published before.
 */
export type EdgeCases = Block & {
  _schema: 'edgecases';
  title: string;
  emptyLink?: EmptyPointer<ContentLink>;
  emptyContentLink?: EmptyPointer<ContentLink>;
  folderLink: ContentLink;
  unpublishedLink: ContentLink;
  deletedLink: ContentLink;
  emptyReference?: EmptyPointer<ContentReference>;
  unpublishedReference: ContentReference;
  deletedReference: ContentReference;
  nestedReference: ContentReference;
  emptyAsset?: EmptyPointer<ContentAsset>;
  deletedAsset: ContentAsset;
};
