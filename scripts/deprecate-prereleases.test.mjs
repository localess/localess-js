import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { deprecationPlan } from './deprecate-prereleases.mjs';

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
