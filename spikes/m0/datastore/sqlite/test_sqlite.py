#!/usr/bin/env python3
"""SQLite semantic evidence for the Chez Nours datastore spike.

This exercises local SQLite, not Cloudflare D1. D1-specific conclusions require
the remote Workers binding and Time Travel control plane.
"""

from __future__ import annotations

import json
import shutil
import sqlite3
import threading
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
TMP = ROOT / ".tmp" / "sqlite"
DB = TMP / "allocation.db"
SCHEMA = Path(__file__).with_name("schema.sql")
PROPERTY = "chez-nours"


def iso_now(offset_minutes: int = 0) -> str:
    return (datetime.now(timezone.utc) + timedelta(minutes=offset_minutes)).isoformat()


def connect() -> sqlite3.Connection:
    connection = sqlite3.connect(DB, timeout=5, isolation_level=None)
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA busy_timeout = 5000")
    return connection


def allocate(command_key: str, hold_id: str, nights: list[str]) -> dict[str, str]:
    """Atomically create a hold and all requested night allocations.

    The command key makes a retry after a lost response safe. A command-key
    collision with a different payload is rejected.
    """

    fingerprint = json.dumps({"hold_id": hold_id, "nights": nights}, sort_keys=True)
    connection = connect()
    try:
        connection.execute("BEGIN IMMEDIATE")
        prior = connection.execute(
            "SELECT fingerprint, result_json FROM command_results WHERE command_key = ?",
            (command_key,),
        ).fetchone()
        if prior:
            if prior[0] != fingerprint:
                raise ValueError("IDEMPOTENCY_CONFLICT")
            connection.commit()
            return json.loads(prior[1])

        connection.execute(
            "INSERT INTO holds(id, status, expires_at, created_at) VALUES (?, 'ACTIVE', ?, ?)",
            (hold_id, iso_now(30), iso_now()),
        )
        connection.executemany(
            "INSERT INTO night_allocations(property_id, night, kind, owner_id, expires_at) "
            "VALUES (?, ?, 'HOLD', ?, ?)",
            [(PROPERTY, night, hold_id, iso_now(30)) for night in nights],
        )
        result = {"hold_id": hold_id, "status": "ACTIVE"}
        connection.execute(
            "INSERT INTO command_results(command_key, fingerprint, hold_id, result_json, created_at) "
            "VALUES (?, ?, ?, ?, ?)",
            (command_key, fingerprint, hold_id, json.dumps(result, sort_keys=True), iso_now()),
        )
        connection.commit()
        return result
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


class SQLiteAllocationTests(unittest.TestCase):
    def setUp(self) -> None:
        if TMP.exists():
            shutil.rmtree(TMP)
        TMP.mkdir(parents=True)
        connection = sqlite3.connect(DB)
        connection.executescript(SCHEMA.read_text())
        connection.close()

    def test_parallel_same_night_has_one_winner(self) -> None:
        barrier = threading.Barrier(2)
        outcomes: list[tuple[str, str]] = []

        def contender(label: str) -> None:
            barrier.wait()
            try:
                allocate(f"command-{label}", f"hold-{label}", ["2027-01-10"])
                outcomes.append((label, "won"))
            except sqlite3.IntegrityError:
                outcomes.append((label, "conflict"))

        threads = [threading.Thread(target=contender, args=(label,)) for label in ("a", "b")]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()

        self.assertEqual(sorted(result for _, result in outcomes), ["conflict", "won"])
        connection = connect()
        self.assertEqual(connection.execute("SELECT count(*) FROM night_allocations").fetchone()[0], 1)
        self.assertEqual(connection.execute("SELECT count(*) FROM holds").fetchone()[0], 1)
        connection.close()

    def test_multi_night_conflict_rolls_back_entire_hold(self) -> None:
        allocate("existing-command", "existing-hold", ["2027-02-11"])
        with self.assertRaises(sqlite3.IntegrityError):
            allocate(
                "crossing-command",
                "crossing-hold",
                ["2027-02-10", "2027-02-11", "2027-02-12"],
            )
        connection = connect()
        self.assertIsNone(connection.execute("SELECT id FROM holds WHERE id = 'crossing-hold'").fetchone())
        free_partial = connection.execute(
            "SELECT night FROM night_allocations WHERE owner_id = 'crossing-hold'"
        ).fetchall()
        self.assertEqual(free_partial, [])
        connection.close()

    def test_expiry_cleanup_allows_fresh_retry(self) -> None:
        allocate("expired-command", "expired-hold", ["2027-03-10", "2027-03-11"])
        connection = connect()
        connection.execute("BEGIN IMMEDIATE")
        connection.execute("UPDATE holds SET expires_at = ? WHERE id = 'expired-hold'", (iso_now(-1),))
        connection.execute(
            "UPDATE night_allocations SET expires_at = ? WHERE owner_id = 'expired-hold'",
            (iso_now(-1),),
        )
        connection.execute(
            "DELETE FROM night_allocations WHERE expires_at IS NOT NULL AND expires_at <= ?",
            (iso_now(),),
        )
        connection.execute(
            "UPDATE holds SET status = 'EXPIRED' WHERE status = 'ACTIVE' AND expires_at <= ?",
            (iso_now(),),
        )
        connection.commit()
        connection.close()

        result = allocate("retry-command", "retry-hold", ["2027-03-10", "2027-03-11"])
        self.assertEqual(result["hold_id"], "retry-hold")

    def test_committed_but_lost_response_is_safe_to_retry(self) -> None:
        first = allocate("ambiguous-command", "ambiguous-hold", ["2027-04-10"])
        # Simulate the caller losing the successful response, then retrying.
        retried = allocate("ambiguous-command", "ambiguous-hold", ["2027-04-10"])
        self.assertEqual(first, retried)
        connection = connect()
        self.assertEqual(connection.execute("SELECT count(*) FROM holds").fetchone()[0], 1)
        self.assertEqual(connection.execute("SELECT count(*) FROM night_allocations").fetchone()[0], 1)
        connection.close()

    def test_logical_backup_copy_restores_known_state(self) -> None:
        allocate("backup-command", "backup-hold", ["2027-05-10"])
        backup = TMP / "allocation.backup.db"
        source = connect()
        destination = sqlite3.connect(backup)
        source.backup(destination)
        destination.close()
        source.close()

        connection = connect()
        connection.execute("DELETE FROM night_allocations")
        connection.execute("DELETE FROM holds")
        connection.close()

        restored = sqlite3.connect(backup)
        self.assertEqual(restored.execute("SELECT count(*) FROM holds").fetchone()[0], 1)
        self.assertEqual(restored.execute("PRAGMA integrity_check").fetchone()[0], "ok")
        restored.close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
