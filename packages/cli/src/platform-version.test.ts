import { afterEach, describe, expect, it } from 'vitest';

import {
  COMMAND_REQUIREMENTS,
  isAtLeast,
  platformProblem,
  platformVersion,
  requiredCliVersion,
  setRunningCommand,
  updateCliHint,
} from './platform-version';

const answer = (version?: string) => new Response('{}', { headers: version === undefined ? {} : { 'X-Localess-Version': version } });

describe('isAtLeast', () => {
  it('accepts an equal version', () => {
    expect(isAtLeast('4.0.0', '4.0.0')).toBe(true);
  });

  it('accepts a higher major, minor and patch', () => {
    expect(isAtLeast('5.0.0', '4.9.9')).toBe(true);
    expect(isAtLeast('4.10.0', '4.9.0')).toBe(true);
    expect(isAtLeast('4.0.1', '4.0.0')).toBe(true);
  });

  it('rejects a lower major, minor and patch', () => {
    expect(isAtLeast('3.9.9', '4.0.0')).toBe(false);
    expect(isAtLeast('4.0.0', '4.1.0')).toBe(false);
    expect(isAtLeast('4.0.0', '4.0.1')).toBe(false);
  });

  it('treats a dev build as satisfying its own version', () => {
    expect(isAtLeast('4.0.0-dev.20260513180146', '4.0.0')).toBe(true);
  });
});

describe('platformVersion', () => {
  it('reads the version from the header', () => {
    expect(platformVersion(answer('5.0.0'))).toBe('5.0.0');
    expect(platformVersion(answer('5.1.0-dev.20261223'))).toBe('5.1.0-dev.20261223');
  });

  it.each([undefined, '', 'main', '5', '5.0', 'v5.0.0', '5.0.0, 5.0.0'])('reads %j as unknown', value => {
    expect(platformVersion(answer(value))).toBeUndefined();
  });
});

describe('platformProblem', () => {
  afterEach(() => setRunningCommand(''));

  it('names the command, both versions and what to do about an older Localess', () => {
    expect(platformProblem('5.3.0', 'schema push')).toBe(
      '"npx @localess/cli schema push" needs Localess 5.4.0 or later, and this one is 5.3.0. Update Localess, or use an older @localess/cli.'
    );
  });

  it('applies the minimum of the running command', () => {
    expect(platformProblem('4.9.0')).toBeUndefined();
    setRunningCommand('type generate');
    expect(platformProblem('4.9.0')).toContain('"npx @localess/cli type generate"');
  });

  it('accepts the minimum, a newer version and a newer major', () => {
    for (const version of ['5.4.0', '5.4.0-dev.1', '5.10.1', '6.0.0', '10.0.0']) {
      expect(platformProblem(version, 'schema push'), version).toBeUndefined();
    }
  });

  it('asks for 5.4.0 where schemas are read or written, and only there', () => {
    const needs = Object.keys(COMMAND_REQUIREMENTS).filter(it => platformProblem('5.3.0', it));
    expect(needs).toEqual(['schema pull', 'schema diff', 'schema push', 'type generate']);
  });

  it('accepts an unknown version, and any version for a command that needs none', () => {
    expect(platformProblem(undefined, 'schema push')).toBeUndefined();
    expect(platformProblem('4.9.0', 'schema validate')).toBeUndefined();
  });
});

describe('requiredCliVersion', () => {
  const body = { details: { agent: 'Localess-CLI-Client', minimumVersion: '5.2.0' } };

  it('reads the minimum of a 426, and of no other status', () => {
    expect(requiredCliVersion(426, body)).toBe('5.2.0');
    expect(requiredCliVersion(400, body)).toBeUndefined();
  });

  it.each([undefined, null, 'text', {}, { details: null }, { details: {} }, { details: { minimumVersion: 5 } }])(
    'finds none in the body %j',
    other => {
      expect(requiredCliVersion(426, other)).toBeUndefined();
    }
  );

  it('takes a version only, since it ends up in a command to copy', () => {
    expect(requiredCliVersion(426, { details: { minimumVersion: '5.2.0; rm -rf ~' } })).toBeUndefined();
  });
});

describe('updateCliHint', () => {
  it('names both versions and the command to run', () => {
    expect(updateCliHint('5.2.0', '5.0.0')).toBe(
      'This Localess needs @localess/cli 5.2.0 or later. You have 5.0.0. Run: npm install --save-dev @localess/cli@5'
    );
  });
});
