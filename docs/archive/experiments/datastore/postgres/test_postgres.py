#!/usr/bin/env python3
"""Real local PostgreSQL allocation and logical-restore evidence.

This starts an isolated PostgreSQL cluster under the spike directory. It does
not claim to test a managed provider's network, control plane, PITR, or SLA.
"""

from __future__ import annotations

import os
import shutil
import subprocess
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
TMP = ROOT / ".tmp" / "postgres"
DATA = TMP / "data"
# macOS limits Unix socket paths to 103 bytes; the repository path is longer.
# This explicit spike-only directory remains under the authorized /private/tmp.
SOCKET = Path("/private/tmp/chez-nours-m0-pg16-socket")
BACKUP = TMP / "allocation.dump"
PORT = "55439"
DB = "allocation_spike"
SCHEMA = Path(__file__).with_name("schema.sql")


def binary(name: str) -> str:
    path = shutil.which(name)
    if not path:
        raise unittest.SkipTest(f"{name} is not installed")
    return path


def run(command: list[str], *, check: bool = True, capture: bool = True) -> subprocess.CompletedProcess[str]:
    return subprocess.run(command, check=check, text=True, capture_output=capture)


def psql(sql: str, *, database: str = DB, check: bool = True) -> subprocess.CompletedProcess[str]:
    return run(
        [
            binary("psql"),
            "-X",
            "-v",
            "ON_ERROR_STOP=1",
            "-h",
            str(SOCKET),
            "-p",
            PORT,
            "-d",
            database,
            "-Atqc",
            sql,
        ],
        check=check,
    )


def allocation_sql(command_key: str, hold_id: str, nights: list[str]) -> str:
    fingerprint = f"{hold_id}:{','.join(nights)}"
    values = ",".join(
        f"('chez-nours', DATE '{night}', 'HOLD', '{hold_id}', clock_timestamp() + interval '30 minutes')"
        for night in nights
    )
    return f"""
BEGIN;
INSERT INTO command_results(command_key, fingerprint, hold_id, result_json)
VALUES ('{command_key}', '{fingerprint}', '{hold_id}', '{{"hold_id":"{hold_id}","status":"ACTIVE"}}');
INSERT INTO holds(id, status, expires_at)
VALUES ('{hold_id}', 'ACTIVE', clock_timestamp() + interval '30 minutes');
INSERT INTO night_allocations(property_id, night, kind, owner_id, expires_at)
VALUES {values};
COMMIT;
"""


class PostgreSQLAllocationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        # Homebrew may install libpq client tools (psql/initdb/pg_ctl) without
        # the PostgreSQL server. initdb then fails later with a less useful
        # message, so make the candidate evidence gap explicit here.
        binary("postgres")
        if TMP.exists():
            shutil.rmtree(TMP)
        if SOCKET.exists():
            shutil.rmtree(SOCKET)
        DATA.parent.mkdir(parents=True)
        SOCKET.mkdir(parents=True)
        run([binary("initdb"), "-D", str(DATA), "--auth=trust", "--no-locale", "--encoding=UTF8"])
        with (DATA / "postgresql.conf").open("a") as config:
            config.write(f"\nport = {PORT}\nunix_socket_directories = '{SOCKET}'\nlisten_addresses = ''\n")
        run([binary("pg_ctl"), "-D", str(DATA), "-l", str(TMP / "postgres.log"), "start"])
        deadline = time.monotonic() + 10
        while time.monotonic() < deadline:
            ready = run([binary("pg_isready"), "-h", str(SOCKET), "-p", PORT], check=False)
            if ready.returncode == 0:
                break
            time.sleep(0.1)
        else:
            raise RuntimeError("local PostgreSQL did not become ready")
        run([binary("createdb"), "-h", str(SOCKET), "-p", PORT, DB])

    @classmethod
    def tearDownClass(cls) -> None:
        if DATA.exists():
            run([binary("pg_ctl"), "-D", str(DATA), "stop", "-m", "fast"], check=False)
        if SOCKET.exists():
            shutil.rmtree(SOCKET)

    def setUp(self) -> None:
        psql("DROP SCHEMA public CASCADE; CREATE SCHEMA public;")
        psql(SCHEMA.read_text())

    def test_parallel_same_night_has_one_winner(self) -> None:
        statements = [
            "BEGIN; SELECT pg_sleep(0.2); " + allocation_sql("command-a", "hold-a", ["2027-01-10"]).replace("BEGIN;", "", 1),
            "BEGIN; SELECT pg_sleep(0.2); " + allocation_sql("command-b", "hold-b", ["2027-01-10"]).replace("BEGIN;", "", 1),
        ]
        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(lambda sql: psql(sql, check=False), statements))
        self.assertEqual(sum(result.returncode == 0 for result in results), 1)
        loser = next(result for result in results if result.returncode != 0)
        self.assertIn("duplicate key value violates unique constraint", loser.stderr)
        self.assertEqual(psql("SELECT count(*) FROM night_allocations").stdout.strip(), "1")
        self.assertEqual(psql("SELECT count(*) FROM holds").stdout.strip(), "1")

    def test_multi_night_conflict_rolls_back_entire_hold(self) -> None:
        psql(allocation_sql("existing-command", "existing-hold", ["2027-02-11"]))
        failed = psql(
            allocation_sql(
                "crossing-command", "crossing-hold", ["2027-02-10", "2027-02-11", "2027-02-12"]
            ),
            check=False,
        )
        self.assertNotEqual(failed.returncode, 0)
        self.assertEqual(psql("SELECT count(*) FROM holds WHERE id = 'crossing-hold'").stdout.strip(), "0")
        self.assertEqual(
            psql("SELECT count(*) FROM night_allocations WHERE owner_id = 'crossing-hold'").stdout.strip(),
            "0",
        )

    def test_expiry_cleanup_allows_fresh_retry(self) -> None:
        psql(allocation_sql("expired-command", "expired-hold", ["2027-03-10", "2027-03-11"]))
        psql("""
BEGIN;
UPDATE holds SET expires_at = clock_timestamp() - interval '1 minute' WHERE id = 'expired-hold';
UPDATE night_allocations SET expires_at = clock_timestamp() - interval '1 minute' WHERE owner_id = 'expired-hold';
DELETE FROM night_allocations WHERE expires_at IS NOT NULL AND expires_at <= clock_timestamp();
UPDATE holds SET status = 'EXPIRED' WHERE status = 'ACTIVE' AND expires_at <= clock_timestamp();
COMMIT;
""")
        psql(allocation_sql("retry-command", "retry-hold", ["2027-03-10", "2027-03-11"]))
        self.assertEqual(psql("SELECT count(*) FROM night_allocations WHERE owner_id = 'retry-hold'").stdout.strip(), "2")

    def test_committed_but_lost_response_can_be_reconciled_before_retry(self) -> None:
        psql(allocation_sql("ambiguous-command", "ambiguous-hold", ["2027-04-10"]))
        # A caller that loses the COMMIT response first checks its durable command key.
        result = psql(
            "SELECT result_json->>'hold_id' FROM command_results "
            "WHERE command_key = 'ambiguous-command' AND fingerprint = 'ambiguous-hold:2027-04-10'"
        ).stdout.strip()
        self.assertEqual(result, "ambiguous-hold")
        duplicate = psql(allocation_sql("ambiguous-command", "other-hold", ["2027-04-10"]), check=False)
        self.assertNotEqual(duplicate.returncode, 0)
        self.assertEqual(psql("SELECT count(*) FROM holds").stdout.strip(), "1")

    def test_pg_dump_and_restore_preserve_known_state(self) -> None:
        psql(allocation_sql("backup-command", "backup-hold", ["2027-05-10"]))
        run([binary("pg_dump"), "-h", str(SOCKET), "-p", PORT, "-Fc", "-f", str(BACKUP), DB])
        psql("DELETE FROM night_allocations; DELETE FROM holds; DELETE FROM command_results;")
        restore_db = "allocation_restore"
        run([binary("dropdb"), "-h", str(SOCKET), "-p", PORT, "--if-exists", restore_db])
        run([binary("createdb"), "-h", str(SOCKET), "-p", PORT, restore_db])
        run([binary("pg_restore"), "-h", str(SOCKET), "-p", PORT, "-d", restore_db, str(BACKUP)])
        restored = psql("SELECT count(*) FROM holds", database=restore_db).stdout.strip()
        self.assertEqual(restored, "1")


if __name__ == "__main__":
    unittest.main(verbosity=2)
