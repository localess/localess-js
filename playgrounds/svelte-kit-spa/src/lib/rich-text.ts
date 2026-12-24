/** Other hosts whose links open without asking: your own domains and those of partners you trust. */
const TRUSTED_HOSTS = ['localess.app'];

/** Stands for this site when resolving a link, so a path stays here and `//example.com` does not. */
const THIS_SITE = 'https://this-site.invalid';

/** Whether a link leads to a site the visitor must confirm: any web address but this site's paths and {@link TRUSTED_HOSTS}. */
export function leavesSite(href: string): boolean {
  if (!URL.canParse(href, THIS_SITE)) return false;
  const url = new URL(href, THIS_SITE);
  return /^https?:$/.test(url.protocol) && url.origin !== THIS_SITE && !TRUSTED_HOSTS.includes(url.hostname);
}

/** A heading's anchor: `markdown-h2` for `Markdown H2`. */
export function headingId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
}

const MARK_CLASSES: Record<string, string> = {
  bold: 'font-bold',
  italic: 'italic',
  strike: 'line-through',
  underline: 'underline',
  code: 'font-mono',
  link: 'text-teal-600',
};

/** The classes for a text's marks: a component that replaces `text` applies its formatting itself. */
export function markClasses(marks: { type: string }[] = []): string | undefined {
  return (
    marks
      .map(mark => MARK_CLASSES[mark.type])
      .filter(Boolean)
      .join(' ') || undefined
  );
}
