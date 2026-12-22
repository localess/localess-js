import { decodeEntities } from '../entities.js';
import { sanitizeUrl } from '../escape.js';
import type { LocalessRichTextMark, LocalessRichTextNode } from '../model.js';

/** An underline as the Localess Markdown editor writes it, Markdown having none. */
const UNDERLINE = /^<u>([\s\S]*?)<\/u>/i;
const LINE_BREAK = /^(?:\n|<br\s*\/?>)/i;
const ENTITY = /^&(?:#x?[0-9a-f]+|[a-z]+);/i;

/**
 * Parses Markdown inline content into inline nodes with marks. A newline in
 * `source` is a hard line break; the caller joins the lines of a paragraph with
 * a space otherwise.
 *
 * Supported: `**strong**`/`__strong__`, `*em*`/`_em_`, `~~strike~~`,
 * `` `code` ``, `<u>underline</u>`, `[text](href)`, `![alt](src "title")`,
 * `<br>`, character references, and `\` escapes. Everything else — reference
 * links, autolinks, other HTML — is left as literal text, since the model has
 * nowhere to put it. So is an image when the document is not `forDisplay`, where
 * a line break becomes a space.
 *
 * Code spans win over every other marker, matching CommonMark: the contents of
 * `` `**x**` `` are literal.
 */
export function parseInline(source: string, forDisplay: boolean, marks: LocalessRichTextMark[] = []): LocalessRichTextNode[] {
  const nodes: LocalessRichTextNode[] = [];
  let text = '';
  let index = 0;
  const withMarks = () => (marks.length ? { marks: [...marks] } : {});

  const flush = () => {
    if (text === '') return;
    nodes.push({ type: 'text', text, ...withMarks() });
    text = '';
  };

  const push = (children: LocalessRichTextNode[]) => {
    flush();
    nodes.push(...children);
  };

  while (index < source.length) {
    const char = source[index];

    if (char === '\\' && index + 1 < source.length && /[\\`*_~[\]()#+\-.!<>|&]/.test(source[index + 1])) {
      text += source[index + 1];
      index += 2;
      continue;
    }

    if (char === '`') {
      const fence = /^`+/.exec(source.slice(index))![0];
      const close = source.indexOf(fence, index + fence.length);
      if (close !== -1) {
        const code = source.slice(index + fence.length, close).replaceAll('\n', ' ');
        flush();
        nodes.push({ type: 'text', text: code, marks: [...marks, { type: 'code' }] });
        index = close + fence.length;
        continue;
      }
    }

    if (char === '!' && source[index + 1] === '[') {
      const image = matchLink(source, index + 1);
      if (image) {
        if (forDisplay)
          push([{ type: 'image', attrs: { src: image.href, alt: plainText(image.label), title: image.title }, ...withMarks() }]);
        else text += source.slice(index, image.end);
        index = image.end;
        continue;
      }
    }

    if (char === '[') {
      const link = matchLink(source, index);
      if (link) {
        const mark: LocalessRichTextMark = { type: 'link', attrs: { href: link.href, target: null, rel: null, class: null } };
        push(parseInline(link.label, forDisplay, [...marks, mark]));
        index = link.end;
        continue;
      }
    }

    const lineBreak = (char === '\n' || char === '<') && LINE_BREAK.exec(source.slice(index));
    if (lineBreak) {
      if (forDisplay) push([{ type: 'hardBreak', ...withMarks() }]);
      else text += ' ';
      index += lineBreak[0].length;
      continue;
    }

    const underline = char === '<' && UNDERLINE.exec(source.slice(index));
    if (underline) {
      push(parseInline(underline[1], forDisplay, [...marks, { type: 'underline' }]));
      index += underline[0].length;
      continue;
    }

    const entity = char === '&' && ENTITY.exec(source.slice(index));
    if (entity) {
      text += decodeEntities(entity[0]);
      index += entity[0].length;
      continue;
    }

    const emphasis = matchEmphasis(source, index);
    if (emphasis) {
      push(parseInline(emphasis.inner, forDisplay, [...marks, emphasis.mark]));
      index = emphasis.end;
      continue;
    }

    text += char;
    index++;
  }

  flush();
  return nodes;
}

/** The text of Markdown without its formatting, for an `alt`. */
function plainText(source: string): string {
  return parseInline(source, true)
    .map(node => (node.type === 'text' ? node.text : node.type === 'image' ? (node.attrs.alt ?? '') : ' '))
    .join('');
}

interface EmphasisMatch {
  inner: string;
  mark: LocalessRichTextMark;
  end: number;
}

const DELIMITERS: Array<{ token: string; type: LocalessRichTextMark['type'] }> = [
  { token: '~~', type: 'strike' },
  { token: '**', type: 'bold' },
  { token: '__', type: 'bold' },
  { token: '*', type: 'italic' },
  { token: '_', type: 'italic' },
];

function matchEmphasis(source: string, index: number): EmphasisMatch | null {
  for (const { token, type } of DELIMITERS) {
    if (!source.startsWith(token, index) || !flanking(source, index).canOpen) continue;
    const contentStart = index + token.length;
    const close = findClosing(source, token, contentStart);
    if (close === -1) continue;
    const inner = source.slice(contentStart, close);
    // `**` with nothing between is literal, not empty emphasis.
    if (inner === '') continue;
    return { inner, mark: { type } as LocalessRichTextMark, end: close + token.length };
  }
  return null;
}

/**
 * Whether the run of delimiters at `index` can open and close emphasis, by CommonMark's flanking rules: not next
 * to the whitespace of `2 * 3 * 4`, and for `_` not inside a word, so `snake_case_name` stays as it is.
 */
function flanking(source: string, index: number): { canOpen: boolean; canClose: boolean } {
  const char = source[index];
  let start = index;
  while (source[start - 1] === char) start--;
  let end = index;
  while (source[end] === char) end++;
  const before = characterClass(source[start - 1]);
  const after = characterClass(source[end]);
  const left = after !== 'space' && (after !== 'punctuation' || before !== 'other');
  const right = before !== 'space' && (before !== 'punctuation' || after !== 'other');
  if (char !== '_') return { canOpen: left, canClose: right };
  return { canOpen: left && (!right || before === 'punctuation'), canClose: right && (!left || after === 'punctuation') };
}

/** The class of a character for {@link flanking}; the start and the end of the text count as whitespace. */
function characterClass(char: string | undefined): 'space' | 'punctuation' | 'other' {
  if (char === undefined || /\s/.test(char)) return 'space';
  return /[\p{P}\p{S}]/u.test(char) ? 'punctuation' : 'other';
}

/**
 * Finds the closing delimiter for an emphasis run.
 *
 * When the closing run is longer than the delimiter — `***` closing a `**` —
 * the delimiter is taken from the **end** of the run, leaving the leading
 * characters to close any inner emphasis. That is what makes
 * `**bold *and italic***` nest correctly instead of ending the strong early.
 */
function findClosing(source: string, token: string, from: number): number {
  const char = token[0];
  let index = from;
  while (index < source.length) {
    if (source[index] === '\\') {
      index += 2;
      continue;
    }
    if (source[index] === char) {
      let runEnd = index;
      while (runEnd < source.length && source[runEnd] === char) runEnd++;
      if (runEnd - index >= token.length && flanking(source, index).canClose) return runEnd - token.length;
      index = runEnd;
      continue;
    }
    index++;
  }
  return -1;
}

interface LinkMatch {
  label: string;
  /** Checked by `sanitizeUrl`: `''` when it is refused. */
  href: string;
  title: string | null;
  end: number;
}

function matchLink(source: string, index: number): LinkMatch | null {
  let depth = 0;
  let labelEnd = -1;
  for (let i = index; i < source.length; i++) {
    const char = source[i];
    if (char === '\\') {
      i++;
      continue;
    }
    if (char === '[') depth++;
    else if (char === ']') {
      depth--;
      if (depth === 0) {
        labelEnd = i;
        break;
      }
    }
  }
  if (labelEnd === -1 || source[labelEnd + 1] !== '(') return null;

  let parens = 0;
  let targetEnd = -1;
  for (let i = labelEnd + 1; i < source.length; i++) {
    const char = source[i];
    if (char === '\\') {
      i++;
      continue;
    }
    if (char === '(') parens++;
    else if (char === ')') {
      parens--;
      if (parens === 0) {
        targetEnd = i;
        break;
      }
    }
  }
  if (targetEnd === -1) return null;

  const target = source.slice(labelEnd + 2, targetEnd).trim();

  // `<...>` may contain spaces, so unwrap before splitting. Outside brackets the
  // first whitespace ends the destination — what follows is a Markdown title.
  let href: string;
  let rest: string;
  if (target.startsWith('<')) {
    const close = target.indexOf('>');
    href = close === -1 ? target.slice(1) : target.slice(1, close);
    rest = close === -1 ? '' : target.slice(close + 1);
  } else {
    href = target.split(/\s+/)[0] ?? '';
    rest = target.slice(href.length);
  }
  const title = /^\s+(?:"([\s\S]*)"|'([\s\S]*)'|\(([\s\S]*)\))$/.exec(rest);

  return {
    label: source.slice(index + 1, labelEnd),
    href: sanitizeUrl(decodeEntities(href)),
    title: title ? unescape(title[1] ?? title[2] ?? title[3]) || null : null,
    end: targetEnd + 1,
  };
}

/** The text of a link title: backslash escapes and character references are resolved, formatting is not. */
function unescape(source: string): string {
  return decodeEntities(source.replace(/\\([!-/:-@[-`{-~])/g, '$1'));
}
