import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = resolve(root, 'milestones/m1-experience-skeleton/candidate-manifest-m1.json');
const excludedDirectories = new Set(['.git', 'node_modules', '.tmp', 'coverage', 'playwright-report', 'test-results']);
const explicitFiles = [
  '.gitignore',
  'prd.md',
  'requirements.md',
  'walking-skeleton/.nvmrc',
  'walking-skeleton/package.json',
  'walking-skeleton/package-lock.json',
  'milestones/m1-experience-skeleton/plan.md',
  'milestones/m0-feasibility/m1-test-matrix.md',
  'milestones/m0-feasibility/qaf-disposition.md',
];
const sourceRoots = ['app', 'assets', 'backend', 'design', 'docs', 'scripts', 'spikes', 'walking-skeleton'];
const sha256 = (value) => createHash('sha256').update(value).digest('hex');

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory() && excludedDirectories.has(entry.name)) continue;
    const absolute = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listFiles(absolute));
    else if (entry.isFile()) files.push(absolute);
  }
  return files;
}

const candidates = new Set();
for (const sourceRoot of sourceRoots) {
  const absolute = resolve(root, sourceRoot);
  try {
    await stat(absolute);
    for (const file of await listFiles(absolute)) candidates.add(file);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}
for (const file of explicitFiles) candidates.add(resolve(root, file));

const manifestFiles = [];
for (const absolute of [...candidates].sort()) {
  const path = relative(root, absolute).split(sep).join('/');
  const filename = path.split('/').at(-1);
  const envSecretFile = filename === '.env' || filename === '.env.local'
    || (filename.startsWith('.env.') && !filename.endsWith('.example') && !filename.endsWith('.sample'));
  if (envSecretFile || path === relative(root, outputPath).split(sep).join('/')) continue;
  let contents;
  try { contents = await readFile(absolute); }
  catch (error) {
    if (error.code === 'ENOENT') continue;
    throw error;
  }
  manifestFiles.push({ path, bytes: contents.byteLength, sha256: sha256(contents) });
}

const gitHead = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const candidateSha256 = sha256(JSON.stringify(manifestFiles));
const manifest = {
  schemaVersion: 1,
  candidateId: `m1-${candidateSha256.slice(0, 16)}`,
  candidateSha256,
  createdAt: new Date().toISOString(),
  gitHead,
  worktreeState: 'uncommitted source snapshot; candidate hash is authoritative for the listed files',
  runtime: { node: process.version, chromeEvidence: 'Google Chrome 156.0.8078.74 (independent QA browser run)' },
  includedFileCount: manifestFiles.length,
  hashScope: 'Application/design/assets, tests, fixtures, migrations, dependencies lockfile, source requirements, and M1 test contract.',
  exclusions: [
    'This manifest itself',
    'walking-skeleton/.env.local and other local secret/runtime state',
    'node_modules, local SQLite state, generated browser/performance reports, and historical milestone assessments',
  ],
  files: manifestFiles,
};

await writeFile(outputPath, `${JSON.stringify(manifest, null, 2)}\n`, { mode: 0o644 });
process.stdout.write(`${manifest.candidateId} ${manifest.candidateSha256} (${manifest.includedFileCount} files)\n`);
