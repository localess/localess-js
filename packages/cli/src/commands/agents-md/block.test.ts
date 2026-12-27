import { describe, expect, it } from 'vitest';

import {
  BEGIN_MARKER,
  buildBlock,
  END_MARKER,
  importsAgentsMd,
  inlineGuide,
  locateBlock,
  ManagedBlockError,
  type PackageGuide,
  removeBlock,
  staleSkillReferences,
  upsertBlock,
} from './block';

const AGENTS = [
  '# @localess/react — guide for coding agents',
  '',
  'Paths in this file are relative to the package.',
  '',
  '## Rules',
  '',
  '- Read `docs/setup.md` and [the plugin](docs/vite-plugin.md#options); `./docs/api.md` too.',
  '',
  '```ts',
  '## not a heading',
  'const path = `docs/inside-a-fence.md`;',
  '```',
  '',
  '### Detail',
  '',
].join('\n');

const react: PackageGuide = {
  name: '@localess/react',
  version: '5.0.0',
  path: 'node_modules/@localess/react',
  agents: AGENTS,
  skill: true,
};
const client: PackageGuide = {
  name: '@localess/client',
  version: '5.0.0',
  path: 'node_modules/@localess/client',
  agents: null,
  skill: true,
};
const model: PackageGuide = { name: '@localess/model', version: '5.0.0', path: 'node_modules/@localess/model', agents: null, skill: false };

describe('inlineGuide', () => {
  const inlined = inlineGuide(AGENTS, '../../node_modules/@localess/react') as string;

  it('starts at the first ## heading, leaving out the intro written for standalone reading', () => {
    expect(inlined.startsWith('#### Rules')).toBe(true);
    expect(inlined).not.toContain('guide for coding agents');
  });

  it('demotes headings two levels, but not lines in a code fence', () => {
    expect(inlined).toContain('\n##### Detail');
    expect(inlined).toContain('\n## not a heading');
  });

  it('rewrites docs/ paths in code spans and links, but not in a code fence', () => {
    expect(inlined).toContain('`../../node_modules/@localess/react/docs/setup.md`');
    expect(inlined).toContain('](../../node_modules/@localess/react/docs/vite-plugin.md#options)');
    expect(inlined).toContain('`../../node_modules/@localess/react/docs/api.md`');
    expect(inlined).toContain('`docs/inside-a-fence.md`');
  });

  it('leaves a span that only follows a code span alone, and rewrites link definitions', () => {
    const text = inlineGuide('## A\n\nSee `a`docs/q` and\n[ref]: docs/x.md\n', 'P') as string;
    expect(text).toContain('See `a`docs/q`');
    expect(text).toContain('[ref]: P/docs/x.md');
  });

  it('keeps every heading below the package heading, and closes a fence the guide leaves open', () => {
    const text = inlineGuide('## A\n\n# Top\n\n```ts\nconst a = 1;\n', 'P') as string;
    expect(text).toContain('\n#### Top');
    expect(text.endsWith('const a = 1;\n```')).toBe(true);
    expect(locateBlock(buildBlock([{ ...react, agents: '## A\n\n```ts\nopen\n' }]))).toEqual(expect.objectContaining({ start: 0 }));
  });

  it('is null for a guide with no ## heading', () => {
    expect(inlineGuide('# Title\n\nJust text.\n', 'x')).toBeNull();
  });
});

describe('buildBlock', () => {
  const block = buildBlock([client, model, react]);

  it('opens and closes with the markers', () => {
    expect(block.split('\n')[0]).toBe(BEGIN_MARKER);
    expect(block.split('\n').at(-1)).toBe(END_MARKER);
  });

  it('inlines a package with AGENTS.md under a heading with its version', () => {
    expect(block).toContain('### `@localess/react` 5.0.0\n\n#### Rules');
  });

  it('points to SKILL.md for a package with no AGENTS.md, and leaves out one with neither', () => {
    expect(block).toContain('read `node_modules/@localess/client/SKILL.md`');
    expect(block).not.toContain('@localess/model');
  });

  it('has no @ at the start of a word outside code in its own text (package text is checked by verify-agent-docs)', () => {
    const outsideCode = block.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
    expect(outsideCode).not.toMatch(/(^|\s)@/m);
  });

  it('tells how to run the command with the package name npx needs', () => {
    expect(block).toContain('`npx @localess/cli agents-md`');
  });
});

describe('locateBlock', () => {
  it('ignores a marker indented as a code block', () => {
    expect(locateBlock(`# Doc\n\n    ${BEGIN_MARKER}\n`)).toBeNull();
  });

  it('finds whole-line markers and ignores ones in a code fence or inside a line', () => {
    const text = ['# App', '```', BEGIN_MARKER, '```', `see ${BEGIN_MARKER}`, BEGIN_MARKER, 'x', END_MARKER].join('\n');
    expect(locateBlock(text)).toEqual({ start: 5, end: 7 });
  });

  it.each([
    [[BEGIN_MARKER, END_MARKER, BEGIN_MARKER, END_MARKER], /2 Localess blocks \(BEGIN markers on lines 1, 3\)/],
    [[BEGIN_MARKER, 'x'], /line 1, but no END/],
    [['x', END_MARKER], /line 2, but no BEGIN/],
    [[END_MARKER, BEGIN_MARKER], /closes the Localess block on line 1, before it opens on line 2/],
  ])('refuses a malformed block, naming the lines', (lines, message) => {
    expect(() => locateBlock(lines.join('\n'))).toThrow(ManagedBlockError);
    expect(() => locateBlock(lines.join('\n'))).toThrow(message);
  });
});

describe('upsertBlock', () => {
  const block = `${BEGIN_MARKER}\nnew\n${END_MARKER}`;

  it('makes a missing or blank file the block alone', () => {
    expect(upsertBlock(null, block)).toBe(`${block}\n`);
    expect(upsertBlock('\n\n', block)).toBe(`${block}\n`);
  });

  it('appends after one blank line, whatever the file ended with', () => {
    expect(upsertBlock('# App', block)).toBe(`# App\n\n${block}\n`);
    expect(upsertBlock('# App\n\n\n', block)).toBe(`# App\n\n${block}\n`);
  });

  it('replaces the block in place and keeps the rest', () => {
    const text = `# App\n\n${BEGIN_MARKER}\nold\n${END_MARKER}\n\n## Mine\n`;
    expect(upsertBlock(text, block)).toBe(`# App\n\n${block}\n\n## Mine\n`);
  });

  it.each([
    ['an unclosed fence', '# App\n\n```sh\nnpm test\n'],
    ['an unclosed tilde fence', '# App\n\n~~~~\n'],
  ])('refuses to append after %s, where the block would be hidden', (_, text) => {
    expect(() => upsertBlock(text, block)).toThrow(/never closed/);
  });

  it('does not take a one-line triple-backtick span for a fence, so a second run finds the block', () => {
    const once = upsertBlock('# App\n\n```npm run build```\n\nMore.\n', block);
    expect(upsertBlock(once, block)).toBe(once);
  });

  it('keeps the line endings of every line outside the block, mixed ones too', () => {
    const text = `# App\nline LF\nline CRLF\r\n${BEGIN_MARKER}\nold\n${END_MARKER}\r\nend\n`;
    expect(upsertBlock(text, block)).toBe(`# App\nline LF\nline CRLF\r\n${BEGIN_MARKER}\nnew\n${END_MARKER}\r\nend\n`);
  });

  it('does not add a newline to user text after the block that lacks one', () => {
    const text = `${BEGIN_MARKER}\nnew\n${END_MARKER}\n\nmine`;
    expect(upsertBlock(text, block)).toBe(text);
  });

  it('keeps CRLF line endings', () => {
    const text = `# App\r\n\r\n${BEGIN_MARKER}\r\nold\r\n${END_MARKER}\r\n`;
    expect(upsertBlock(text, block)).toBe(`# App\r\n\r\n${BEGIN_MARKER}\r\nnew\r\n${END_MARKER}\r\n`);
  });

  it('gives the same file when run twice', () => {
    const once = upsertBlock('# App\n', block);
    expect(upsertBlock(once, block)).toBe(once);
  });
});

describe('removeBlock', () => {
  it('takes out the block and the blank line before it', () => {
    expect(removeBlock(`# App\n\n${BEGIN_MARKER}\nx\n${END_MARKER}\n`)).toBe('# App\n');
    expect(removeBlock(`# App\n\n${BEGIN_MARKER}\nx\n${END_MARKER}\n\n## Mine\n`)).toBe('# App\n\n## Mine\n');
  });

  it('leaves an empty string when the block was all there was', () => {
    expect(removeBlock(`${BEGIN_MARKER}\nx\n${END_MARKER}\n`)).toBe('');
  });

  it('returns the text as is when there is no block', () => {
    expect(removeBlock('# App\n')).toBe('# App\n');
  });
});

describe('importsAgentsMd', () => {
  it.each(['@AGENTS.md', 'Read this: @AGENTS.md\n', 'Read @AGENTS.md.', '@./AGENTS.md', `# x\n${BEGIN_MARKER}`])(
    'accepts %j beside AGENTS.md',
    text => {
      expect(importsAgentsMd(text)).toBe(true);
    }
  );

  it.each(['See AGENTS.md', 'me@AGENTS.md', '@AGENTS.mdx', '@docs/AGENTS.md', '@../AGENTS.md', '`@AGENTS.md`', '```\n@AGENTS.md\n```'])(
    'rejects %j beside AGENTS.md',
    text => {
      expect(importsAgentsMd(text)).toBe(false);
    }
  );

  it('wants @../AGENTS.md in .claude/CLAUDE.md', () => {
    expect(importsAgentsMd('@../AGENTS.md', true)).toBe(true);
    expect(importsAgentsMd('@AGENTS.md', true)).toBe(false);
  });
});

describe('staleSkillReferences', () => {
  it('finds lines that name the SKILL.md of a migrated package, outside the block', () => {
    const text = [
      '@node_modules/@localess/react/SKILL.md',
      '@node_modules/@localess/client/SKILL.md',
      BEGIN_MARKER,
      'read `node_modules/@localess/react/SKILL.md`',
      END_MARKER,
    ].join('\n');
    expect(staleSkillReferences(text, ['@localess/react'])).toEqual([{ line: 1, name: '@localess/react' }]);
  });
});
