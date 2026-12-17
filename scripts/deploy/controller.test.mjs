import test from 'node:test';
import assert from 'node:assert/strict';
import { eligibleRun, promote } from './controller.mjs';

const trusted = { head_sha: 'abc', head_branch: 'main', event: 'push', status: 'completed',
  conclusion: 'success', repository: { full_name: 'ghecquet/chez-nours' } };

test('only a successful trusted main commit is eligible', () => {
  assert.equal(eligibleRun([trusted], 'abc'), trusted);
  for (const change of [{ event: 'pull_request' }, { head_branch: 'feature' },
    { conclusion: 'failure' }, { status: 'in_progress' }, { head_sha: 'old' },
    { repository: { full_name: 'someone/chez-nours' } }]) {
    assert.equal(eligibleRun([{ ...trusted, ...change }], 'abc'), undefined);
  }
});

test('production is promoted only after staging passes', async () => {
  const calls = [];
  await promote('abc', {
    activate: async env => { calls.push(`activate ${env}`); return 'old'; },
    verify: async env => { calls.push(`verify ${env}`); },
    restore: async () => assert.fail('Unexpected rollback'),
  });
  assert.deepEqual(calls, ['activate staging', 'verify staging', 'activate production', 'verify production']);
});

test('staging failure blocks production and restores staging', async () => {
  const calls = [];
  await assert.rejects(promote('abc', {
    activate: async env => { calls.push(`activate ${env}`); return 'old'; },
    verify: async () => { throw new Error('Unhealthy staging'); },
    restore: async (env, version) => calls.push(`restore ${env} ${version}`),
  }));
  assert.deepEqual(calls, ['activate staging', 'restore staging old']);
});

test('production failure restores production and staging in reverse order', async () => {
  const calls = [];
  await assert.rejects(promote('abc', {
    activate: async env => `${env}-old`,
    verify: async env => { if (env === 'production') throw new Error('Unhealthy production'); },
    restore: async (env, version) => calls.push([env, version]),
  }));
  assert.deepEqual(calls, [['production', 'production-old'], ['staging', 'staging-old']]);
});

test('rollback continues if restoring one environment fails', async () => {
  const calls = [];
  await assert.rejects(promote('abc', {
    activate: async () => 'old',
    verify: async env => { if (env === 'production') throw new Error('Failure'); },
    restore: async env => { calls.push(env); if (env === 'production') throw new Error('Rollback failure'); },
  }), error => error.errors.length === 2);
  assert.deepEqual(calls, ['production', 'staging']);
});
