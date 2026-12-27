/** What `localess type generate` writes for the schemas the docs use, in the shape of the generated file. */
import type { ContentAsset, ContentLink, ContentReference, ContentRichText } from '@localess/model';

export type Page = {
  _id: string;
  _schema: 'Page';
  title?: string;
  description?: string;
  body?: (Article | Button | Card | Gallery | Hero)[];
  buttons?: Button[];
  content?: ContentRichText;
  image?: ContentAsset;
  cta?: ContentLink;
  link?: ContentLink;
  author?: ContentReference;
  related?: ContentReference[];
  brochure?: ContentAsset;
  items?: Button[];
};

export type Article = {
  _id: string;
  _schema: 'Article';
  title: string;
  /** A `markdown` field. */
  text?: string;
  body?: ContentRichText;
  author?: ContentReference;
  image?: ContentAsset;
};

export type BlogPost = { _id: string; _schema: 'BlogPost'; title: string; author?: ContentReference; related?: ContentReference[] };

export type Author = { _id: string; _schema: 'Author'; name: string; image?: ContentAsset };

export type Button = { _id: string; _schema: 'Button'; label: string; link?: ContentLink; type?: 'primary' | 'secondary' };

export type Card = { _id: string; _schema: 'Card'; title?: string };

export type Content = { _id: string; _schema: 'Content'; body?: ContentRichText };

export type Gallery = { _id: string; _schema: 'Gallery'; images?: ContentAsset[]; items?: Card[] };

export type Header = { _id: string; _schema: 'Header'; title?: string; items?: Button[] };

export type Hero = {
  _id: string;
  _schema: 'Hero';
  title: string;
  image?: ContentAsset;
  brochure?: ContentAsset;
  video?: ContentAsset;
  cta?: ContentLink;
  ctaLabel?: string;
  items?: Card[];
};

export type HeroBlock = Hero;
export type HeroSection = {
  _id: string;
  _schema: 'HeroSection';
  title: string;
  date?: string;
  body?: ContentRichText;
  image?: ContentAsset;
  imageAlt?: string;
  cta?: ContentLink;
  ctaLabel?: string;
  button?: Button;
  cards?: Card[];
};
