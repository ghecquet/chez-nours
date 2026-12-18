import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { eligibleRun, promote } from './controller.mjs';
import { smoke } from './smoke.mjs';

const base = join(homedir(), 'Library/Application Support/chez-nours-deploy');
const label = 'com.chez-nours.staging';
const origin = 'https://staging.chez-nours.com';
const repository = 'ghecquet/chez-nours';
const run = (file, args, options = {}) => execFileSync(file, args, {
  stdio: ['ignore', 'pipe', 'pipe'], timeout: 180_000, ...options,
}).toString().trim();
const save = (path, value) => {
  writeFileSync(`${path}.next`, JSON.stringify(value), { mode: 0o600 });
  renameSync(`${path}.next`, path);
};
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function stagingArguments(args) {
  if (args.length === 1 && args[0] === '--check') return null;
  if (args.length !== 2 || args[0] !== '--sha' || !/^[a-f0-9]{40}$/.test(args[1])) {
    throw new Error('Usage: macos-staging.mjs --check | --sha <40-character application SHA>');
  }
  return args[1];
}

export function assertStagingConfig(config) {
  const env = config.application?.env;
  if (env?.PUBLIC_ORIGIN !== origin || env.AUTH_HOST !== '127.0.0.1'
    || env.AUTH_PORT !== '4397' || env.SMOOBU_LIVE_CHECKOUT === 'true'
    || env.SMOOBU_AIRBNB_PUBLISH_LINKS !== 'false'
    || (env.SMOOBU_TEST_CHECKOUT === 'true' && env.SMOOBU_TEST_ISOLATED !== 'true')) {
    throw new Error('Staging requires its loopback origin, test isolation and disabled live payments/Airbnb publishing');
  }
  for (const path of [config.nodePath, config.pythonPath, config.application.workingDirectory]) {
    if (typeof path !== 'string' || !path.startsWith('/')) throw new Error('Staging paths must be absolute');
  }
  return config;
}

const xml = value => String(value).replace(/[&<>"']/g,
  character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]);

export function launchAgent(config, application, logDirectory) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>${label}</string>
<key>ProgramArguments</key><array><string>${xml(config.nodePath)}</string><string>server/main.mjs</string></array>
<key>WorkingDirectory</key><string>${xml(application.workingDirectory)}</string>
<key>EnvironmentVariables</key><dict>${Object.entries(application.env).map(([key, value]) => `<key>${xml(key)}</key><string>${xml(value)}</string>`).join('')}</dict>
<key>RunAtLoad</key><true/><key>KeepAlive</key><true/>
<key>Umask</key><integer>63</integer>
<key>StandardOutPath</key><string>${xml(join(logDirectory, 'staging.stdout.log'))}</string>
<key>StandardErrorPath</key><string>${xml(join(logDirectory, 'staging.stderr.log'))}</string>
</dict></plist>\n`;
}

async function validateRelease(sha) {
  const response = await fetch(`https://api.github.com/repos/${repository}/actions/workflows/release.yml/runs?branch=main&head_sha=${sha}&status=success&per_page=100`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'chez-nours-staging-deploy' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`GitHub validation lookup failed: HTTP ${response.status}`);
  if (!eligibleRun((await response.json()).workflow_runs, sha)) throw new Error(`No successful main validation for ${sha}`);
}

async function prepare(config, sha) {
  const release = join(base, 'releases', sha);
  if (existsSync(join(release, '.deploy-ready'))) return release;
  const archive = join(base, 'state', `${sha}.tgz`);
  run('/usr/bin/curl', ['--fail', '--silent', '--show-error', '--location', '--max-time', '120',
    `https://codeload.github.com/${repository}/tar.gz/${sha}`, '--output', archive]);
  mkdirSync(release, { recursive: true, mode: 0o700 });
  run('/usr/bin/tar', ['-xzf', archive, '--strip-components=1', '-C', release]);
  run(join(dirname(config.nodePath), 'npm'), ['ci', '--omit=dev', '--ignore-scripts', '--prefix', join(release, 'booking')], {
    env: { ...process.env, PATH: `${dirname(config.nodePath)}:/opt/homebrew/bin:/usr/bin:/bin` },
  });
  mkdirSync(join(release, 'booking/public/assets'), { recursive: true });
  writeFileSync(join(release, 'booking/public/assets/deployment.json'), `${JSON.stringify({ sha })}\n`);
  writeFileSync(join(release, '.deploy-ready'), `${sha}\n`);
  return release;
}

function listener() {
  const result = spawnSync('/usr/sbin/lsof', ['-nP', '-t', '-iTCP:4397', '-sTCP:LISTEN'], { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0 && result.status !== 1) throw new Error('Cannot inspect the staging listener');
  return [...new Set(result.stdout.trim().split(/\s+/).filter(Boolean).map(Number))];
}

async function activate(config, previous, application) {
  const domain = `gui/${process.getuid()}`;
  const target = `${domain}/${label}`;
  const loaded = spawnSync('/bin/launchctl', ['print', target], { stdio: 'ignore' }).status === 0;
  if (loaded) run('/bin/launchctl', ['bootout', target]);
  else {
    const pids = listener();
    if (pids.some(pid => pid !== previous.unmanagedPid)) throw new Error('Unexpected staging listener; refresh the operator-managed baseline before deploying');
    if (pids.length) {
      const cwd = run('/usr/sbin/lsof', ['-a', '-p', String(pids[0]), '-d', 'cwd', '-Fn']);
      if (!cwd.split('\n').includes(`n${previous.workingDirectory}`)) throw new Error('Staging process working directory differs from its baseline');
      process.kill(pids[0], 'SIGTERM');
    }
  }
  for (let attempt = 0; listener().length && attempt < 60; attempt++) await sleep(250);
  if (listener().length) throw new Error('Previous staging process did not stop');
  const plist = join(homedir(), 'Library/LaunchAgents', `${label}.plist`);
  mkdirSync(dirname(plist), { recursive: true });
  writeFileSync(`${plist}.next`, launchAgent(config, application, join(base, 'logs')), { mode: 0o600 });
  run('/usr/bin/plutil', ['-lint', `${plist}.next`]);
  renameSync(`${plist}.next`, plist);
  run('/bin/launchctl', ['bootstrap', domain, plist]);
}

async function main(config, sha) {
  const currentPath = join(base, 'state/current.json');
  const journal = join(base, 'state/rollback.json');
  const restore = async previous => {
    await activate(config, previous, previous);
    save(currentPath, previous);
    unlinkSync(journal);
  };
  if (existsSync(journal)) await restore(JSON.parse(readFileSync(journal, 'utf8')));
  await validateRelease(sha);
  const release = await prepare(config, sha);
  const previous = existsSync(currentPath) ? JSON.parse(readFileSync(currentPath, 'utf8')) : config.application;
  const next = { workingDirectory: join(release, 'booking'), env: config.application.env };
  await promote(sha, {
    async activate() {
      save(journal, previous);
      try { await activate(config, previous, next); }
      catch (error) { await restore(previous); throw error; }
      return previous;
    },
    async verify() {
      let failure;
      for (let attempt = 0; attempt < 12; attempt++) {
        try { await smoke('http://127.0.0.1:4397', sha); await smoke(origin, sha); return; }
        catch (error) { failure = error; await sleep(2000); }
      }
      throw failure;
    },
    restore: async (_environment, old) => restore(old),
  }, ['staging']);
  save(currentPath, next);
  unlinkSync(journal);
  console.log(`Deployed ${sha} to staging on this Mac.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const locked = process.argv[2] === '--lock-held';
  const args = process.argv.slice(locked ? 3 : 2);
  const sha = stagingArguments(args);
  const config = assertStagingConfig(JSON.parse(readFileSync(join(base, 'staging.json'), 'utf8')));
  if (sha === null) {
    for (const file of [config.nodePath, config.pythonPath]) if (!existsSync(file)) throw new Error(`Missing runtime: ${file}`);
    if (!existsSync(config.application.env.AUTH_STATE_DIRECTORY)) throw new Error('Existing staging state directory is missing');
    if (!listener().length) throw new Error('Staging is not listening on port 4397');
    await smoke('http://127.0.0.1:4397');
    await smoke(origin);
    console.log('Existing macOS staging configuration, health and media verified. No deployment performed.');
  } else if (locked) await main(config, sha);
  else {
    for (const directory of ['state', 'logs', 'releases']) mkdirSync(join(base, directory), { recursive: true, mode: 0o700 });
    // macOS has no flock executable; keep a kernel lock across exec into Node.
    const lock = 'import fcntl,os,sys\nf=os.open(sys.argv[1],os.O_CREAT|os.O_RDWR,0o600)\ntry: fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB)\nexcept BlockingIOError: sys.exit("Another staging deployment is running")\nos.set_inheritable(f,True)\nos.execv(sys.argv[2],sys.argv[2:])\n';
    const result = spawnSync(config.pythonPath, ['-c', lock, join(base, 'state/deploy.lock'),
      config.nodePath, process.argv[1], '--lock-held', ...args], { stdio: 'inherit' });
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  }
}
