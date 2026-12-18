import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { assertStagingConfig, launchAgent, stagingArguments } from './macos-staging.mjs';

const config = {
  nodePath: '/opt/node/bin/node', pythonPath: '/usr/bin/python3',
  application: {
    workingDirectory: '/Users/owner/Application Support/staging/booking',
    env: { PUBLIC_ORIGIN: 'https://staging.chez-nours.com', AUTH_HOST: '127.0.0.1',
      AUTH_PORT: '4397', SMOOBU_LIVE_CHECKOUT: 'false', SMOOBU_AIRBNB_PUBLISH_LINKS: 'false',
      SMOOBU_TEST_CHECKOUT: 'true', SMOOBU_TEST_ISOLATED: 'true',
      POSTGRES_CONFIG_DATABASE_URL: 'postgresql://localhost/test?host=/tmp/socket&application_name=staging',
      AUTH_STATE_DIRECTORY: '/tmp/existing-staging/auth' },
  },
};

test('macOS staging rejects production origins, live payments and non-isolated test checkout', () => {
  assert.equal(assertStagingConfig(config), config);
  for (const change of [{ PUBLIC_ORIGIN: 'https://chez-nours.com' }, { SMOOBU_LIVE_CHECKOUT: 'true' },
    { SMOOBU_AIRBNB_PUBLISH_LINKS: 'true' }, { SMOOBU_TEST_ISOLATED: 'false' },
    { AUTH_HOST: '0.0.0.0' }, { AUTH_PORT: '4396' }]) {
    assert.throws(() => assertStagingConfig({ ...config,
      application: { ...config.application, env: { ...config.application.env, ...change } } }));
  }
});

test('the macOS updater requires an immutable SHA', () => {
  assert.equal(stagingArguments(['--check']), null);
  assert.equal(stagingArguments(['--sha', 'a'.repeat(40)]), 'a'.repeat(40));
  for (const args of [[], ['--sha', 'main'], ['--sha', 'a'.repeat(40), '--extra'],
    ['--sha', 'a'.repeat(40) + '\ninjected'], ['--environment', 'production']]) {
    assert.throws(() => stagingArguments(args));
  }
});

test('launch agent retains the existing staging state and escapes database parameters', () => {
  const plist = launchAgent(config, config.application, '/Users/owner/Library/Logs/staging');
  assert.ok(plist.includes('/tmp/existing-staging/auth'));
  assert.ok(plist.includes('socket&amp;application_name=staging'));
  assert.ok(plist.includes('/Users/owner/Application Support/staging/booking'));
  if (process.platform === 'darwin') {
    const result = spawnSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', '--', '-'], {
      input: plist, encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
    const agent = JSON.parse(result.stdout);
    assert.deepEqual(agent.EnvironmentVariables, config.application.env);
    assert.deepEqual(agent.ProgramArguments, [config.nodePath, 'server/main.mjs']);
    assert.equal(agent.WorkingDirectory, config.application.workingDirectory);
  }
});
