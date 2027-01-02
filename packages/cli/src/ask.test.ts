import process from 'node:process';

import { afterEach, describe, expect, it, vi } from 'vitest';

const confirm = vi.fn();
vi.mock('@inquirer/prompts', () => ({ confirm: (options: unknown) => confirm(options) }));

import { ask } from './ask';

describe('ask', () => {
  const terminal = process.stdin.isTTY;
  afterEach(() => {
    process.stdin.isTTY = terminal;
    confirm.mockReset();
  });

  it('answers what was typed in a terminal, with no as the default', async () => {
    process.stdin.isTTY = true;
    for (const answer of [true, false]) {
      confirm.mockResolvedValue(answer);
      expect(await ask('Sure?')).toBe(answer);
    }
    expect(confirm).toHaveBeenCalledWith({ message: 'Sure?', default: false });
  });

  it('does not ask without a terminal, where the prompt would wait on the pipe', async () => {
    process.stdin.isTTY = false;
    expect(await ask('Sure?')).toBeUndefined();
    expect(confirm).not.toHaveBeenCalled();
  });
});
