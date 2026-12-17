import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync, unlinkSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { smoke } from './smoke.mjs';

const repository = 'ghecquet/chez-nours';
const workflow = 'release.yml';
const root = '/opt/chez-nours';
const state = '/var/lib/chez-nours-deploy';
const environments = {
  staging: { service: 'chez-nours-staging', origin: 'https://staging.chez-nours.com' },
  production: { service: 'chez-nours-preview', origin: 'https://chez-nours.com' },
};
const command = (file, args) => execFileSync(file, args, { stdio: ['ignore', 'pipe', 'pipe'], timeout: 180_000 }).toString().trim();
const api = async path => {
  const response = await fetch(`https://api.github.com/repos/${repository}/${path}`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'chez-nours-deploy' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`GitHub API: ${response.status}`);
  return response.json();
};

export function eligibleRun(runs, sha) {
  return runs.find(run => run.head_sha === sha && run.head_branch === 'main'
    && ['push', 'workflow_dispatch'].includes(run.event)
    && run.status === 'completed' && run.conclusion === 'success'
    && run.repository?.full_name === repository);
}

// Reverse every changed environment if either validation fails.
export async function promote(sha, { activate, verify, restore }) {
  const previous = [];
  try {
    for (const environment of ['staging', 'production']) {
      const old = await activate(environment, sha);
      previous.push([environment, old]);
      await verify(environment, sha);
    }
  } catch (error) {
    const failures = [];
    for (const [environment, old] of previous.reverse()) {
      try { await restore(environment, old); }
      catch (rollbackError) { failures.push(rollbackError); }
    }
    throw new AggregateError([error, ...failures], 'Deployment failed; rollback attempted');
  }
}

function override(environment) {
  return `/etc/systemd/system/${environments[environment].service}.service.d/release.conf`;
}

function apply(environment, content) {
  const path = override(environment);
  mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true });
  writeFileSync(`${path}.next`, content, { mode: 0o644 });
  renameSync(`${path}.next`, path);
  command('systemctl', ['daemon-reload']);
  command('systemctl', ['restart', environments[environment].service]);
}

async function prepare(sha) {
  const release = `${root}/releases/${sha}`;
  if (existsSync(`${release}/.deploy-ready`)) return release;
  // Only immutable commits whose trusted workflow succeeded reach this point.
  const archive = `${state}/${sha}.tgz`;
  command('curl', ['--fail', '--silent', '--show-error', '--location', '--max-time', '120',
    `https://codeload.github.com/${repository}/tar.gz/${sha}`, '--output', archive]);
  mkdirSync(release, { recursive: true, mode: 0o755 });
  command('tar', ['-xzf', archive, '--strip-components=1', '-C', release, '--no-same-owner']);
  command('chown', ['-R', 'chez_nours:chez_nours', release]);
  command('runuser', ['-u', 'chez_nours', '--', 'env', `PATH=${root}/node/bin:/usr/bin:/bin`,
    `${root}/node/bin/npm`, 'ci', '--omit=dev', '--ignore-scripts', '--prefix', `${release}/booking`]);
  writeFileSync(`${release}/booking/public/assets/deployment.json`, `${JSON.stringify({ sha })}\n`);
  command('chown', ['-R', 'root:root', release]);
  command('chmod', ['-R', 'a+rX,go-w', release]);
  writeFileSync(`${release}/.deploy-ready`, `${sha}\n`);
  return release;
}

async function main() {
  if (process.getuid() !== 0) throw new Error('Deployment controller must run as root');
  mkdirSync(state, { recursive: true, mode: 0o700 });
  const journal = `${state}/rollback.json`;
  let pending = existsSync(journal) ? JSON.parse(readFileSync(journal, 'utf8')) : [];
  const saveJournal = () => {
    writeFileSync(`${journal}.next`, JSON.stringify(pending), { mode: 0o600 });
    renameSync(`${journal}.next`, journal);
  };
  const restore = (environment, previous) => {
    apply(environment, previous);
    pending = pending.filter(entry => entry[0] !== environment);
    saveJournal();
  };
  // Recover an interrupted promotion before considering another release.
  for (const [environment, previous] of [...pending].reverse()) restore(environment, previous);
  const branch = await api('commits/main');
  const sha = branch.sha;
  if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('Invalid release SHA');
  const marker = `${state}/deployed`;
  if (existsSync(marker) && readFileSync(marker, 'utf8').trim() === sha) return;
  const { workflow_runs: runs } = await api(`actions/workflows/${workflow}/runs?branch=main&status=success&per_page=20`);
  const run = eligibleRun(runs, sha);
  if (!run) { console.log('Waiting for successful main validation.'); return; }
  const attempted = `${state}/attempted`;
  const attempt = `${sha}:${run.id}:${run.run_attempt}`;
  if (existsSync(attempted) && readFileSync(attempted, 'utf8') === attempt) {
    console.log('This release attempt failed; rerun validation or push a fix to retry.');
    return;
  }
  const release = await prepare(sha);
  writeFileSync(attempted, attempt, { mode: 0o600 });
  await promote(sha, {
    activate(environment) {
      const path = override(environment);
      if (!existsSync(path)) throw new Error(`Missing rollback baseline: ${path}`);
      const previous = readFileSync(path, 'utf8');
      pending.push([environment, previous]);
      saveJournal();
      // Register rollback before restart: a failed restart also needs restoration.
      try { apply(environment, `[Service]\nWorkingDirectory=${release}/booking\n`); }
      catch (error) { restore(environment, previous); throw error; }
      return previous;
    },
    async verify(environment) {
      let failure;
      for (let attempt = 0; attempt < 12; attempt++) {
        try { await smoke(environments[environment].origin, sha); return; }
        catch (error) { failure = error; await new Promise(resolve => setTimeout(resolve, 2000)); }
      }
      throw failure;
    },
    restore,
  });
  unlinkSync(journal);
  writeFileSync(`${marker}.next`, `${sha}\n`, { mode: 0o600 });
  renameSync(`${marker}.next`, marker);
  console.log(`Deployed ${sha} to staging and production.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
