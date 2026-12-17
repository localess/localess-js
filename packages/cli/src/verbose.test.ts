import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setVerbose, verbose } from './verbose';

describe('verbose', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    setVerbose(false);
    vi.restoreAllMocks();
  });

  it('prints nothing until it is switched on', () => {
    verbose('read en.json');
    expect(console.error).not.toHaveBeenCalled();
  });

  it('prints to stderr, so stdout stays the result of the command', () => {
    setVerbose(true);
    verbose('read en.json');
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('[verbose] read en.json'));
    expect(console.log).not.toHaveBeenCalled();
  });
});
