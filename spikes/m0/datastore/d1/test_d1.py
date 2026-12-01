#!/usr/bin/env python3
"""Actual local Wrangler/Miniflare D1 binding evidence, not remote D1."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import time
import unittest
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
D1 = Path(__file__).resolve().parent
WRANGLER = ROOT / "node_modules" / ".bin" / "wrangler"
CONFIG = D1 / "wrangler.jsonc"
SCHEMA = D1 / "schema.sql"
STATE = D1 / ".wrangler"
TMP = ROOT / ".tmp" / "d1"
EXPORT = TMP / "logical-export.sql"
PORT = 8792
BASE = f"http://127.0.0.1:{PORT}"


def environment() -> dict[str, str]:
    result = os.environ.copy()
    result.update({
        "WRANGLER_LOG_PATH": "/private/tmp/chez-nours-wrangler.log",
        "WRANGLER_SEND_METRICS": "false",
        "CI": "1",
    })
    return result


def wrangler(*arguments: str) -> subprocess.CompletedProcess[str]:
    if not WRANGLER.exists():
        raise unittest.SkipTest("spike-local Wrangler is not installed")
    return subprocess.run(
        [str(WRANGLER), *arguments, "--config", str(CONFIG)],
        cwd=ROOT,
        env=environment(),
        check=True,
        text=True,
        capture_output=True,
    )


def request(path: str, payload: dict | None = None) -> tuple[int, dict]:
    body = None if payload is None else json.dumps(payload).encode()
    operation = urllib.request.Request(
        BASE + path,
        data=body,
        method="GET" if payload is None else "POST",
        headers={"content-type": "application/json"},
    )
    try:
        with urllib.request.urlopen(operation, timeout=5) as response:
            return response.status, json.load(response)
    except urllib.error.HTTPError as error:
        try:
            return error.code, json.load(error)
        finally:
            error.close()


class LocalD1AllocationTests(unittest.TestCase):
    server: subprocess.Popen

    @classmethod
    def setUpClass(cls) -> None:
        if STATE.exists():
            shutil.rmtree(STATE)
        if TMP.exists():
            shutil.rmtree(TMP)
        TMP.mkdir(parents=True)
        wrangler("d1", "execute", "chez-nours-m0-local", "--local", "--file", str(SCHEMA), "--yes")
        cls.start_server()

    @classmethod
    def start_server(cls) -> None:
        cls.log = (TMP / "wrangler-dev.log").open("a")
        cls.server = subprocess.Popen(
            [
                str(WRANGLER), "dev", "--local", "--ip", "127.0.0.1", "--port", str(PORT),
                "--config", str(CONFIG), "--log-level", "error",
            ],
            cwd=ROOT,
            env=environment(),
            stdout=cls.log,
            stderr=subprocess.STDOUT,
            text=True,
        )
        deadline = time.monotonic() + 15
        while time.monotonic() < deadline:
            if cls.server.poll() is not None:
                cls.log.flush()
                raise RuntimeError((TMP / "wrangler-dev.log").read_text())
            try:
                if request("/health")[0] == 200:
                    return
            except OSError:
                time.sleep(0.1)
        raise RuntimeError("local Wrangler D1 worker did not become ready")

    @classmethod
    def stop_server(cls) -> None:
        if cls.server.poll() is None:
            cls.server.terminate()
            try:
                cls.server.wait(timeout=10)
            except subprocess.TimeoutExpired:
                cls.server.kill()
                cls.server.wait(timeout=5)
        cls.log.close()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.stop_server()

    def setUp(self) -> None:
        self.assertEqual(request("/reset", {})[0], 200)

    @staticmethod
    def allocation(command: str, hold: str, nights: list[str]) -> tuple[int, dict]:
        return request("/allocate", {"commandKey": command, "holdId": hold, "nights": nights})

    def test_parallel_same_night_has_one_winner(self) -> None:
        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(
                lambda label: self.allocation(f"command-{label}", f"hold-{label}", ["2027-01-10"]),
                ("a", "b"),
            ))
        self.assertEqual(sorted(status for status, _ in results), [201, 409])
        state = request("/state")[1]
        self.assertEqual(len(state["holds"]), 1)
        self.assertEqual(len(state["allocations"]), 1)
        self.assertEqual(len(state["commands"]), 1)

    def test_multi_night_conflict_rolls_back_whole_batch(self) -> None:
        self.assertEqual(self.allocation("existing", "existing-hold", ["2027-02-11"])[0], 201)
        status, _ = self.allocation(
            "crossing", "crossing-hold", ["2027-02-10", "2027-02-11", "2027-02-12"],
        )
        self.assertEqual(status, 409)
        state = request("/state")[1]
        self.assertEqual([row["id"] for row in state["holds"]], ["existing-hold"])
        self.assertEqual([row["night"] for row in state["allocations"]], ["2027-02-11"])
        self.assertEqual([row["command_key"] for row in state["commands"]], ["existing"])

    def test_expiry_cleanup_allows_retry(self) -> None:
        self.assertEqual(self.allocation("expired", "expired-hold", ["2027-03-10", "2027-03-11"])[0], 201)
        self.assertEqual(request("/expire", {"holdId": "expired-hold"})[0], 200)
        self.assertEqual(self.allocation("retry", "retry-hold", ["2027-03-10", "2027-03-11"])[0], 201)
        state = request("/state")[1]
        self.assertEqual(len([row for row in state["allocations"] if row["owner_id"] == "retry-hold"]), 2)

    def test_lost_response_is_reconciled_by_command_key(self) -> None:
        self.allocation("ambiguous", "ambiguous-hold", ["2027-04-10"])
        status, recovered = self.allocation("ambiguous", "ambiguous-hold", ["2027-04-10"])
        self.assertEqual(status, 200)
        self.assertEqual(recovered, {"holdId": "ambiguous-hold", "status": "ACTIVE"})
        self.assertEqual(self.allocation("ambiguous", "other-hold", ["2027-04-11"])[0], 409)
        self.assertEqual(len(request("/state")[1]["holds"]), 1)

    def test_z_local_logical_export_and_restore(self) -> None:
        self.assertEqual(self.allocation("backup", "backup-hold", ["2027-05-10"])[0], 201)
        self.stop_server()
        wrangler(
            "d1", "export", "chez-nours-m0-local", "--local", "--output", str(EXPORT),
            "--skip-confirmation",
        )
        self.assertGreater(EXPORT.stat().st_size, 0)
        shutil.rmtree(STATE)
        wrangler("d1", "execute", "chez-nours-m0-local", "--local", "--file", str(EXPORT), "--yes")
        self.start_server()
        state = request("/state")[1]
        self.assertEqual([row["id"] for row in state["holds"]], ["backup-hold"])
        self.assertEqual([row["night"] for row in state["allocations"]], ["2027-05-10"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
