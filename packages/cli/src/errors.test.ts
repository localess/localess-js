import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { describeError, reportError } from './errors';
import { LocalessApiError } from './models';
import { setVerbose } from './verbose';

describe('describeError', () => {
  it('names a missing file', () => {
    const error = Object.assign(new Error("ENOENT: no such file or directory, open 'gone.json'"), { code: 'ENOENT', path: 'gone.json' });
    expect(describeError(error)).toBe('File not found: gone.json');
  });

  it('names a file without permission', () => {
    expect(describeError(Object.assign(new Error('EACCES'), { code: 'EACCES', path: 'a.json' }))).toBe('No permission for: a.json');
  });

  it('keeps a missing module to one line, without the require stack', () => {
    const error = Object.assign(new Error("Cannot find module 'x'\nRequire stack:\n- /cli/dist/index.mjs"), { code: 'MODULE_NOT_FOUND' });
    expect(describeError(error)).toBe("Cannot find module 'x'");
  });

  it('takes any thrown value', () => {
    expect(describeError('text')).toBe('text');
  });
});

describe('reportError', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    setVerbose(false);
    vi.restoreAllMocks();
  });
  const printed = () => vi.mocked(console.error).mock.calls.map(call => call.join(' '));

  it('prints one line without a stack trace', () => {
    reportError('Failed to pull schemas', new Error('network down'));
    expect(printed()).toEqual(['Failed to pull schemas: network down']);
  });

  it('adds the stack trace in verbose mode', () => {
    setVerbose(true);
    reportError('Failed to pull schemas', new Error('network down'));
    expect(printed()[0]).toBe('Failed to pull schemas: network down');
    expect(printed()[1]).toContain('errors.test.ts');
  });

  it('prints nothing for an API error, which the client has explained in its box', () => {
    reportError('Failed to pull schemas', new LocalessApiError(400, 'Bad Request', 'url', undefined, 'hint'));
    expect(printed()).toEqual([]);
  });

  it('says only "Aborted." when the user leaves a prompt with Ctrl+C', () => {
    const error = Object.assign(new Error('User force closed the prompt with SIGINT'), { name: 'ExitPromptError' });
    reportError('Failed to push', error);
    expect(printed()).toEqual(['Aborted.']);
  });

  it('explains a prompt nobody could answer, as in CI', () => {
    const error = Object.assign(new Error('User force closed the prompt with 0 null'), { name: 'ExitPromptError' });
    reportError('Failed to push', error);
    expect(printed()[0]).toMatch(/^Aborted: the prompt got no answer.*--help/);
  });
});
