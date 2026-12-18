import test from 'node:test';
import assert from 'node:assert/strict';
import { updateCommand } from '../update.mjs';
import { deploymentOptions, promote } from './controller.mjs';

const sha = 'a'.repeat(40);

test('manual update selects the environment and preserves an immutable SHA', () => {
  const command = updateCommand(['prod', '--host', 'operator@vm', '--sha', sha, '--dry-run'], {});
  assert.equal(command.dryRun, true);
  assert.equal(command.args.at(-2), 'operator@vm');
  assert.ok(command.args.at(-1).endsWith(`--environment production --sha ${sha}`));
  assert.equal(updateCommand(['staging'], { CHEZ_NOURS_DEPLOY_HOST: 'vm' }).args.at(-2), 'vm');
  assert.ok(updateCommand(['--help'], {}).help.includes('--dry-run'));
});

test('invalid input cannot introduce SSH options or remote shell commands', () => {
  for (const host of ['-oProxyCommand=bad', 'vm;id', 'vm$(id)', "vm'", 'user@vm other']) {
    assert.throws(() => updateCommand(['staging', '--host', host], {}));
  }
  for (const args of [[], ['other'], ['__proto__'], ['constructor'], ['prod', '--sha', 'main'], ['prod', '--sha'],
    ['prod', '--host'], ['prod', '--host', 'vm', '--host', 'other'], ['prod', '--oops']]) {
    assert.throws(() => updateCommand(args, { CHEZ_NOURS_DEPLOY_HOST: 'vm' }));
  }
});

test('a jump host is optional and passed as a separate SSH argument', () => {
  assert.ok(!updateCommand(['staging', '--host', 'deploy@vm'], {}).args.includes('-J'));
  const fromEnv = updateCommand(['prod'], {
    CHEZ_NOURS_DEPLOY_HOST: 'deploy@vm', CHEZ_NOURS_DEPLOY_JUMP_HOST: 'operator@bastion:2222',
  });
  assert.equal(fromEnv.args[fromEnv.args.indexOf('-J') + 1], 'operator@bastion:2222');
  assert.equal(fromEnv.args.at(-2), 'deploy@vm');
  const override = updateCommand(['staging', '--jump', 'other@bastion'], {
    CHEZ_NOURS_DEPLOY_HOST: 'deploy@vm', CHEZ_NOURS_DEPLOY_JUMP_HOST: 'old@bastion',
  });
  assert.equal(override.args[override.args.indexOf('-J') + 1], 'other@bastion');
});

test('jump host validation rejects options, shell syntax and invalid ports', () => {
  for (const jump of ['-oProxyCommand=bad', 'host;id', 'host$(id)', "host'", 'host other',
    'user@host,other', 'host:0', 'host:65536', 'host:port', 'host:']) {
    assert.throws(() => updateCommand(['prod'], {
      CHEZ_NOURS_DEPLOY_HOST: 'deploy@vm', CHEZ_NOURS_DEPLOY_JUMP_HOST: jump,
    }));
  }
  assert.throws(() => updateCommand(['prod', '--jump'], { CHEZ_NOURS_DEPLOY_HOST: 'vm' }));
});

test('controller defaults to automatic promotion and rejects malformed manual options', () => {
  assert.equal(deploymentOptions([]).automatic, true);
  assert.deepEqual(deploymentOptions(['--environment', 'production', '--sha', sha]),
    { automatic: false, targets: ['production'], sha });
  for (const args of [['--environment'], ['--environment', 'bad'],
    ['--environment', 'staging', '--sha'], ['--environment', 'all', '--sha', 'main'],
    ['--environment', 'all', '--sha', sha, 'extra']]) assert.throws(() => deploymentOptions(args));
});

test('a staging update leaves production untouched', async () => {
  const calls = [];
  await promote(sha, {
    activate: async env => { calls.push(`activate ${env}`); return 'old'; },
    verify: async env => { calls.push(`verify ${env}`); },
    restore: async () => assert.fail('Unexpected rollback'),
  }, ['staging']);
  assert.deepEqual(calls, ['activate staging', 'verify staging']);
});

test('a failed production update restores production only', async () => {
  const calls = [];
  await assert.rejects(promote(sha, {
    activate: async () => 'old',
    verify: async () => { throw new Error('Unhealthy'); },
    restore: async (env, previous) => calls.push([env, previous]),
  }, ['production']));
  assert.deepEqual(calls, [['production', 'old']]);
});
