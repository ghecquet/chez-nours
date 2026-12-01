#!/usr/bin/env node
import { readFile } from 'node:fs/promises';

const path = process.argv[2];
if (!path) {
  process.stderr.write('usage: node scripts/validate-evidence.mjs <redacted-evidence.json>\n');
  process.exit(2);
}

const evidence = JSON.parse(await readFile(path, 'utf8'));
const errors = [];
if (evidence.schemaVersion !== 1) errors.push('schemaVersion must be 1');
if (!/^cn-m0-[a-z0-9-]+$/.test(evidence.runId ?? '')) errors.push('runId must be an opaque cn-m0-* value');
if (evidence.synthetic !== true) errors.push('synthetic must be true');
if (!evidence.environment || /prod|production|live/i.test(evidence.environment)) errors.push('environment must be named and non-production');
if (!Array.isArray(evidence.stages)) errors.push('stages must be an array');
if (!evidence.cleanup || !['NOT_RUN', 'COMPLETE', 'FAILED_CLOSED'].includes(evidence.cleanup.status)) {
  errors.push('cleanup.status must be NOT_RUN, COMPLETE, or FAILED_CLOSED');
}

const serialized = JSON.stringify(evidence);
for (const forbidden of [/sk_(?:live|test)_/i, /rk_(?:live|test)_/i, /whsec_/i, /postgres(?:ql)?:\/\/[^"\s]+@/i]) {
  if (forbidden.test(serialized)) errors.push('evidence appears to contain a credential or credential-bearing URL');
}

process.stdout.write(`${JSON.stringify({ valid: errors.length === 0, errors }, null, 2)}\n`);
process.exit(errors.length ? 2 : 0);
