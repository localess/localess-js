export const BEGIN_MARKER = '<!-- BEGIN:localess-agent-rules -->';
export const END_MARKER = '<!-- END:localess-agent-rules -->';

/** An installed `@localess/*` package and the agent guide it ships. */
export interface PackageGuide {
  name: string;
  version: string;
  /** The package's folder, relative to the folder of the project's `AGENTS.md`, with `/` separators. */
  path: string;
  /** The package's `AGENTS.md`, or `null` when it ships none. */
  agents: string | null;
  /** Whether the package ships `SKILL.md`, the guide of packages that have no `AGENTS.md` yet. */
  skill: boolean;
}

/** The managed block is malformed: the message names the lines, and nothing is written. */
export class ManagedBlockError extends Error {
  override name = 'ManagedBlockError';
}

const FENCE = /^ {0,3}(`{3,}(?!.*`)|~{3,})/;

/**
 * Splits text into lines, `\r\n` or `\n`, with a flag per line telling whether it is inside a fenced code block, and
 * the fence still open at the end (its 0-based opening line and its characters), if any.
 */
function scan(text: string): { lines: { line: string; fenced: boolean }[]; open: { line: number; fence: string } | null } {
  let open: { line: number; fence: string } | null = null;
  const lines: { line: string; fenced: boolean }[] = [];
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    const opener = FENCE.exec(line)?.[1];
    if (open === null) {
      if (opener) open = { line: index, fence: opener };
      lines.push({ line, fenced: open !== null });
      continue;
    }
    if (opener && opener[0] === open.fence[0] && opener.length >= open.fence.length && line.trim() === opener) open = null;
    lines.push({ line, fenced: true });
  }
  return { lines, open };
}

/** Whether `line` is `marker` on its own, indented less than a code block. */
const isMarkerLine = (line: string, marker: string) => /^ {0,3}\S/.test(line) && line.trim() === marker;

/** Each line of `text` with its own line ending, so text can be spliced without touching the endings around it. */
const splitLines = (text: string) => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];

/** Prefixes `docs/` paths in code spans, inline links and link definitions with the package's `docs/` path. */
function rewriteDocsPaths(line: string, docs: string): string {
  return line
    .replace(/`([^`\n]+)`/g, (span, content: string) =>
      /^(\.\/)?docs\//.test(content) ? `\`${docs}${content.replace(/^(\.\/)?docs\//, '')}\`` : span
    )
    .replace(/\]\((?:\.\/)?docs\//g, `](${docs}`)
    .replace(/^( {0,3}\[[^\]]+\]:\s*)(?:\.\/)?docs\//, `$1${docs}`);
}

/**
 * The part of a package's `AGENTS.md` that goes into the project: everything from its first `## ` heading on, with
 * headings moved below the package's own `###` heading and `docs/` paths made relative to the project's `AGENTS.md`.
 * A code fence the guide leaves open is closed, so it cannot swallow the end marker. `null` when it has no `## `.
 */
export function inlineGuide(agents: string, packagePath: string): string | null {
  const { lines, open } = scan(agents);
  const start = lines.findIndex(({ line, fenced }) => !fenced && /^ {0,3}## /.test(line));
  if (start === -1) return null;
  const docs = `${packagePath}/docs/`;
  const body = lines
    .slice(start)
    .map(({ line, fenced }) => {
      if (fenced) return line;
      const heading = /^ {0,3}(#{1,6})(?=\s|$)/.exec(line);
      const demoted = heading ? `${'#'.repeat(Math.min(Math.max(heading[1].length + 2, 4), 6))}${line.slice(heading[0].length)}` : line;
      return rewriteDocsPaths(demoted, docs);
    })
    .join('\n')
    .trimEnd();
  return open === null ? body : `${body}\n${open.fence}`;
}

/** The section of one package in the managed block, or `null` when the package ships no guide. */
export function guideSection(guide: PackageGuide): string | null {
  const heading = `### \`${guide.name}\` ${guide.version}`;
  const inlined = guide.agents === null ? null : inlineGuide(guide.agents, guide.path);
  if (inlined !== null) return `${heading}\n\n${inlined}`;
  if (guide.agents !== null) return `${heading}\n\nBefore changing code that uses this package, read \`${guide.path}/AGENTS.md\`.`;
  if (guide.skill) return `${heading}\n\nBefore changing code that uses this package, read \`${guide.path}/SKILL.md\`.`;
  return null;
}

/** The managed block for the given packages, without a final newline. Packages that ship no guide are left out. */
export function buildBlock(guides: PackageGuide[]): string {
  const sections = guides.flatMap(guide => guideSection(guide) ?? []);
  return [
    BEGIN_MARKER,
    '<!-- Managed by `npx @localess/cli agents-md`. Run it again after adding, removing or upgrading an `@localess/*` package: edits between these markers are overwritten. -->',
    '',
    '## Localess SDK',
    '',
    'The rules and doc indexes below are copied from the installed `@localess/*` packages, so they match the installed versions. What you remember about Localess may be an older major with different APIs and token rules: follow these. Doc paths are relative to the folder of this file. They are inside `node_modules`, which file search skips, so open them by path, and only the one the task needs.',
    '',
    ...sections.flatMap(section => [section, '']),
    END_MARKER,
  ].join('\n');
}

/** Where the managed block is, as 0-based line indexes of its two markers; `null` when there is none. */
export function locateBlock(text: string): { start: number; end: number } | null {
  const begins: number[] = [];
  const ends: number[] = [];
  scan(text).lines.forEach(({ line, fenced }, index) => {
    if (fenced) return;
    if (isMarkerLine(line, BEGIN_MARKER)) begins.push(index);
    if (isMarkerLine(line, END_MARKER)) ends.push(index);
  });
  const lines = (indexes: number[]) => indexes.map(index => index + 1).join(', ');
  if (begins.length > 1)
    throw new ManagedBlockError(`has ${begins.length} Localess blocks (BEGIN markers on lines ${lines(begins)}); keep one`);
  if (ends.length > 1) throw new ManagedBlockError(`has ${ends.length} END:localess-agent-rules markers (lines ${lines(ends)}); keep one`);
  if (begins.length === 0 && ends.length === 0) return null;
  if (ends.length === 0)
    throw new ManagedBlockError(`opens the Localess block on line ${lines(begins)}, but no END:localess-agent-rules marker closes it`);
  if (begins.length === 0)
    throw new ManagedBlockError(`has an END:localess-agent-rules marker on line ${lines(ends)}, but no BEGIN marker`);
  if (ends[0] < begins[0])
    throw new ManagedBlockError(`closes the Localess block on line ${lines(ends)}, before it opens on line ${lines(begins)}`);
  return { start: begins[0], end: ends[0] };
}

/** The file's first line ending, used for the lines the command writes. */
const eolOf = (text: string) => /\r?\n/.exec(text)?.[0] ?? '\n';

/** Normalizes line endings to `\n`, to compare two versions of a file. */
export const normalizeEol = (text: string) => text.replace(/\r\n/g, '\n');

/**
 * `text` with the managed block put in, replacing the one there, or appended after a blank line. A file that does not
 * exist yet (`null`) or holds only whitespace becomes the block alone. Text outside the block keeps its bytes, line
 * endings included; the block takes the file's first line ending. Throws when the block could not be found again in
 * the result, such as after a code fence the file never closes.
 */
export function upsertBlock(text: string | null, block: string): string {
  const original = text ?? '';
  const eol = eolOf(original);
  const blockText = block.replace(/\n/g, eol);
  const location = locateBlock(original);
  let next: string;
  if (location) {
    const pieces = splitLines(original);
    const ending = /\r?\n$/.exec(pieces[location.end])?.[0] ?? eol;
    next = pieces.slice(0, location.start).join('') + blockText + ending + pieces.slice(location.end + 1).join('');
  } else if (original.trim() === '') {
    next = blockText + eol;
  } else {
    const { open } = scan(original);
    if (open)
      throw new ManagedBlockError(
        `has a code fence opened on line ${open.line + 1} that is never closed, so the block would land inside it; close the fence`
      );
    next = `${original.replace(/(\r?\n)+$/, '')}${eol}${eol}${blockText}${eol}`;
  }
  if (!locateBlock(next)) throw new ManagedBlockError('would hide the Localess block inside a code fence; close the fences in it');
  return next;
}

/** `text` without the managed block, and without the blank line that set it apart. Other lines keep their bytes. */
export function removeBlock(text: string): string {
  const location = locateBlock(text);
  if (!location) return text;
  const pieces = splitLines(text);
  const before = pieces.slice(0, location.start);
  const after = pieces.slice(location.end + 1);
  const blank = (piece: string | undefined) => piece !== undefined && piece.trim() === '';
  while (blank(before.at(-1)) && (after.length === 0 || blank(after[0]))) before.pop();
  if (before.length === 0) while (blank(after[0])) after.shift();
  const next = [...before, ...after].join('');
  return next.trim() === '' ? '' : next;
}

/**
 * Whether a `CLAUDE.md` already brings in the project's `AGENTS.md`: the import that resolves to it from where the
 * `CLAUDE.md` is (`@AGENTS.md` beside it, `@../AGENTS.md` from `.claude/`), outside code, or the managed block itself.
 */
export function importsAgentsMd(text: string, inClaudeFolder = false): boolean {
  const target = inClaudeFolder ? '\\.\\.\\/' : '(\\.\\/)?';
  const pattern = new RegExp(`(^|\\s)@${target}AGENTS\\.md(?=$|[\\s.,;:!?)\\]])`);
  return scan(text).lines.some(
    ({ line, fenced }) => !fenced && (pattern.test(line.replace(/`[^`]*`/g, '')) || isMarkerLine(line, BEGIN_MARKER))
  );
}
/**
 * Lines outside the managed block that import or name the `SKILL.md` of one of `packages`: since those packages ship
 * `AGENTS.md`, their `SKILL.md` only points to it, and the block replaces the line. 1-based line numbers.
 */
export function staleSkillReferences(text: string, packages: string[]): { line: number; name: string }[] {
  let location: { start: number; end: number } | null = null;
  try {
    location = locateBlock(text);
  } catch {
    // A malformed block is reported where it is written; here every line counts.
  }
  return text.split(/\r?\n/).flatMap((line, index) => {
    if (location && index >= location.start && index <= location.end) return [];
    const name = packages.find(pkg => line.includes(`${pkg}/SKILL.md`));
    return name ? [{ line: index + 1, name }] : [];
  });
}
