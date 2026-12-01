import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  backupSQLiteDatabase,
  openDatabase,
  restoreSQLiteDatabase,
  verifySQLiteDatabase,
} from '../../spikes/m0/identity-local/src/database.mjs';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const skeletonRoot = resolve(scriptDirectory, '..');
const repositoryRoot = resolve(skeletonRoot, '..');
const statePath = resolve(skeletonRoot, 'server/.tmp/identity.sqlite');
const migrationsDirectory = resolve(repositoryRoot, 'spikes/m0/identity-local/migrations');
const [command, firstPath, secondPath] = process.argv.slice(2);

try {
  if (command === 'backup') {
    const database = openDatabase(statePath, migrationsDirectory);
    try {
      const target = firstPath
        ? resolve(firstPath)
        : resolve(skeletonRoot, 'server/.tmp/backups', `identity-${new Date().toISOString().replaceAll(':', '-')}.sqlite`);
      mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
      const result = backupSQLiteDatabase(database, target);
      console.log(JSON.stringify({ ...result, action: 'backup', file: target }));
    } finally {
      database.close();
    }
  } else if (command === 'verify') {
    if (!firstPath) throw new Error('usage: node scripts/local-database-recovery.mjs verify <database-file>');
    console.log(JSON.stringify({ ...verifySQLiteDatabase(resolve(firstPath)), action: 'verify' }));
  } else if (command === 'restore') {
    if (!firstPath || !secondPath) throw new Error('usage: node scripts/local-database-recovery.mjs restore <backup-file> <new-database-file>');
    const target = resolve(secondPath);
    mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
    const result = restoreSQLiteDatabase(resolve(firstPath), target, migrationsDirectory);
    console.log(JSON.stringify({ ...result, action: 'restore', file: target }));
  } else {
    throw new Error('usage: node scripts/local-database-recovery.mjs <backup|verify|restore> [paths]');
  }
} catch (error) {
  console.error(JSON.stringify({ error: error.message }));
  process.exitCode = 1;
}
