import { chmodSync, constants, copyFileSync, lstatSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { basename, resolve } from 'node:path';

export function openDatabase(path, migrationsDirectory) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL) STRICT;');
  const applied = new Set(db.prepare('SELECT version FROM schema_migrations').all().map((row) => Number(row.version)));
  const files = readdirSync(migrationsDirectory).filter((name) => /^\d+.*\.sql$/.test(name)).sort();
  for (const file of files) {
    const version = Number.parseInt(file, 10);
    if (applied.has(version)) continue;
    const sql = readFileSync(resolve(migrationsDirectory, file), 'utf8');
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(sql);
      db.prepare('INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (?, ?)').run(version, Date.now());
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw new Error(`migration ${basename(file)} failed`, { cause: error });
    }
  }
  return db;
}

export function transaction(db, operation) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const value = operation();
    db.exec('COMMIT');
    return value;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function regularDatabaseFile(path) {
  const absolutePath = resolve(path);
  const stat = lstatSync(absolutePath);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('database path must be a regular file');
  return absolutePath;
}

export function verifySQLiteDatabase(path) {
  const absolutePath = regularDatabaseFile(path);
  const db = new DatabaseSync(absolutePath);
  try {
    const integrity = db.prepare('PRAGMA integrity_check').get()?.integrity_check;
    if (integrity !== 'ok') throw new Error('database integrity check failed');
    const foreignKeyViolations = db.prepare('PRAGMA foreign_key_check').all();
    if (foreignKeyViolations.length) throw new Error('database foreign-key check failed');
    const migration = db.prepare('SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations').get();
    return { integrity: 'ok', foreignKeyViolations: 0, schemaVersion: Number(migration.version) };
  } finally {
    db.close();
  }
}

export function backupSQLiteDatabase(db, destinationPath) {
  if (!db || typeof db.prepare !== 'function') throw new TypeError('db is required');
  const absolutePath = resolve(destinationPath);
  const sourcePath = db.prepare("PRAGMA database_list").all().find((row) => row.name === 'main')?.file;
  if (!sourcePath || resolve(sourcePath) === absolutePath) throw new Error('backup must use a separate database file');
  try {
    lstatSync(absolutePath);
    throw new Error('backup destination already exists');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const sqlPath = absolutePath.replaceAll("'", "''");
  db.exec(`VACUUM INTO '${sqlPath}'`);
  chmodSync(absolutePath, 0o600);
  return { ...verifySQLiteDatabase(absolutePath), created: true };
}

export function restoreSQLiteDatabase(backupPath, destinationPath, migrationsDirectory) {
  const sourcePath = regularDatabaseFile(backupPath);
  verifySQLiteDatabase(sourcePath);
  const targetPath = resolve(destinationPath);
  if (sourcePath === targetPath) throw new Error('restore destination must differ from backup');
  try {
    lstatSync(targetPath);
    throw new Error('restore destination already exists');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  copyFileSync(sourcePath, targetPath, constants.COPYFILE_EXCL);
  chmodSync(targetPath, 0o600);
  let restored;
  try {
    restored = openDatabase(targetPath, migrationsDirectory);
    const result = verifySQLiteDatabase(targetPath);
    restored.close();
    restored = null;
    return { ...result, restored: true };
  } catch (error) {
    restored?.close();
    rmSync(targetPath, { force: true });
    rmSync(`${targetPath}-wal`, { force: true });
    rmSync(`${targetPath}-shm`, { force: true });
    throw error;
  }
}
