import type { LocalessRichTextNode, LocalessRichTextTableCellAttrs } from '../model.js';
import { type UnsupportedTracker } from '../parse-common.js';
import { parseInline } from './inline.js';

const DELIMITER_ROW = /^ {0,3}\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

/** Whether a pipe table starts at a line: a header row, then a delimiter row with as many cells. */
export function startsTable(lines: string[], index: number): boolean {
  const [header, delimiter] = [lines[index], lines[index + 1]];
  // Without a pipe or a colon the delimiter row is the underline of a setext heading.
  if (delimiter === undefined || !header.includes('|') || !/[|:]/.test(delimiter) || !DELIMITER_ROW.test(delimiter)) return false;
  return splitRow(header).length === splitRow(delimiter).length;
}

/**
 * Parses the pipe table at a line, returning its nodes and the next line index. It ends at a blank line or at
 * the start of another block. A row with too few cells is filled up, one with too many is cut, as on GitHub.
 */
export function parseTable(
  lines: string[],
  start: number,
  startsBlock: (line: string) => boolean,
  tracker: UnsupportedTracker
): [LocalessRichTextNode[], number] {
  const header = splitRow(lines[start]);
  const alignments = splitRow(lines[start + 1]).map(alignment);
  const rows: string[][] = [];
  let index = start + 2;
  while (index < lines.length && lines[index].trim() !== '' && !startsBlock(lines[index])) {
    const cells = splitRow(lines[index]);
    rows.push(header.map((_, column) => cells[column] ?? ''));
    index++;
  }
  if (!tracker.forDisplay) return [tracker.record('table') === 'skip' ? [] : unwrapRows([header, ...rows]), index];

  const row = (type: 'tableHeader' | 'tableCell', cells: string[]): LocalessRichTextNode => ({
    type: 'tableRow',
    content: cells.map((cell, column) => tableCell(type, cell, alignments[column])),
  });
  return [[{ type: 'table', content: [row('tableHeader', header), ...rows.map(cells => row('tableCell', cells))] }], index];
}

function tableCell(type: 'tableHeader' | 'tableCell', cell: string, align: Alignment): LocalessRichTextNode {
  const content: LocalessRichTextNode[] = cell === '' ? [] : [{ type: 'paragraph', content: parseInline(cell, true) }];
  return { type, ...(align ? { attrs: { align } } : {}), content };
}

/** Each row's text as a paragraph. */
function unwrapRows(rows: string[][]): LocalessRichTextNode[] {
  return rows
    .map(cells => cells.filter(cell => cell !== '').join(' '))
    .filter(text => text !== '')
    .map(text => ({ type: 'paragraph', content: parseInline(text, false) }));
}

/** The cells of a row, trimmed. `\|` is a pipe in a cell, in a code span too. */
function splitRow(line: string): string[] {
  const row = line.trim();
  const cells = [''];
  for (let i = row.startsWith('|') ? 1 : 0; i < row.length; i++) {
    if (row[i] === '\\' && row[i + 1] !== undefined) {
      cells[cells.length - 1] += row[i + 1] === '|' ? '|' : row.slice(i, i + 2);
      i++;
    } else if (row[i] === '|') {
      if (i < row.length - 1) cells.push('');
    } else {
      cells[cells.length - 1] += row[i];
    }
  }
  return cells.map(cell => cell.trim());
}

type Alignment = LocalessRichTextTableCellAttrs['align'];

function alignment(delimiter: string): Alignment {
  const left = delimiter.startsWith(':');
  const right = delimiter.endsWith(':');
  if (left && right) return 'center';
  return left ? 'left' : right ? 'right' : null;
}
