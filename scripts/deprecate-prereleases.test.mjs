import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { deprecationPlan, npmCommand, readReleased } from './deprecate-prereleases.mjs';

function packument(versions, tags) {
  return { versions: Object.fromEntries(versions.map(version => [version, {}])), 'dist-tags': tags };
}

describe('deprecationPlan', () => {
  it('takes the test versions of the latest release and of earlier ones, never a release', () => {
    const plan = deprecationPlan(
      packument(['3.0.1-next.20260314-121020.0', '4.1.0-dev.1', '4.1.0', '5.0.0-dev.1', '5.0.0-dev.2', '5.0.0', '5.1.0-dev.1'], {
        latest: '5.0.0',
        dev: '5.1.0-dev.1',
      })
    );
    assert.deepEqual(plan.versions, ['3.0.1-next.20260314-121020.0', '4.1.0-dev.1', '5.0.0-dev.1', '5.0.0-dev.2']);
    assert.equal(plan.range, '>=3.0.1-0 <3.0.1 || >=4.1.0-0 <4.1.0 || >=5.0.0-0 <5.0.0');
    assert.equal(plan.removeNext, false);
  });

  it('leaves out what is deprecated already', () => {
    const answer = packument(['5.0.0-dev.1', '5.0.0'], { latest: '5.0.0' });
    answer.versions['5.0.0-dev.1'].deprecated = 'Test version.';
    assert.deepEqual(deprecationPlan(answer), { versions: [], range: '', removeNext: false });
  });

  it('removes a next tag older than latest, and keeps a newer one', () => {
    const versions = ['3.0.1-next.1', '5.0.0', '6.0.0-next.1'];
    assert.equal(deprecationPlan(packument(versions, { latest: '5.0.0', next: '3.0.1-next.1' })).removeNext, true);
    assert.equal(deprecationPlan(packument(versions, { latest: '5.0.0', next: '6.0.0-next.1' })).removeNext, false);
  });

  it('refuses a latest that is a test version', () => {
    assert.throws(() => deprecationPlan(packument(['5.0.0-dev.1'], { latest: '5.0.0-dev.1' })), /latest is a test version/);
  });
});

describe('npmCommand', () => {
  const args = ['deprecate', '@localess/react@>=4.1.0-0 <4.1.0 || >=5.0.0-0 <5.0.0', 'Test version. Use 5.0.0 or later.'];

  it('starts npm directly, without a shell, outside Windows', () => {
    assert.deepEqual(npmCommand(args, 'linux'), ['npm', args, { stdio: 'inherit' }]);
  });

  it('starts npm in a shell on Windows, with every argument quoted', () => {
    assert.deepEqual(npmCommand(args, 'win32'), [
      'npm "deprecate" "@localess/react@>=4.1.0-0 <4.1.0 || >=5.0.0-0 <5.0.0" "Test version. Use 5.0.0 or later."',
      [],
      { stdio: 'inherit', shell: true },
    ]);
  });

  it('refuses what a Windows shell would read as more than text', () => {
    for (const arg of ['a" & calc', '%PATH%', 'a\nb']) assert.throws(() => npmCommand([arg], 'win32'), /Cannot pass this to npm/);
  });
});

describe('readReleased', () => {
  /** Answers with each `latest` in turn, and counts the pauses. */
  function npmShowing(...latest) {
    const answers = latest.map(version => packument([version], { latest: version }));
    const seen = { pauses: 0 };
    return { seen, read: async () => answers.shift(), pause: async () => seen.pauses++ };
  }

  it('waits until npm shows the release as latest', async () => {
    const { seen, read, pause } = npmShowing('5.0.1', '5.0.1', '5.1.0');
    assert.equal((await readReleased(read, '5.1.0', { pause }))['dist-tags'].latest, '5.1.0');
    assert.equal(seen.pauses, 2);
  });

  it('takes a later release, and any without one to wait for', async () => {
    for (const expected of ['5.1.0', undefined]) {
      const { seen, read, pause } = npmShowing('5.10.0');
      assert.equal((await readReleased(read, expected, { pause }))['dist-tags'].latest, '5.10.0');
      assert.equal(seen.pauses, 0);
    }
  });

  it('gives up after the last attempt', async () => {
    const { read, pause } = npmShowing('5.0.1', '5.0.1');
    await assert.rejects(readReleased(read, '5.1.0', { attempts: 2, pause }), /still shows 5\.0\.1 as latest, not 5\.1\.0/);
  });
});
