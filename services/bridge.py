"""Read newline-delimited JSON from F1 Race Replay's local telemetry server.

The desktop replay is started separately with `python main.py --telemetry`.
This bridge does not embed the Qt/Arcade desktop interface in the browser.
"""

from __future__ import annotations

import json
import copy
from datetime import datetime, timezone
import socket
import threading
from typing import Any


class ReplayBridge:
    def __init__(self, host: str = "127.0.0.1", port: int = 9999) -> None:
        self.host = host
        self.port = port
        self._lock = threading.Lock()
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._latest: dict[str, Any] | None = None
        self._connected = False
        self._status = "Not connected"

    def start(self) -> None:
        if self._thread is not None and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._listen, daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        self._set_status(False, "Disconnected")

    def snapshot(self) -> tuple[bool, str, dict[str, Any] | None]:
        with self._lock:
            return self._connected, self._status, copy.deepcopy(self._latest)

    def _set_status(self, connected: bool, status: str) -> None:
        with self._lock:
            self._connected = connected
            self._status = status

    def _listen(self) -> None:
        while not self._stop.is_set():
            try:
                with socket.create_connection((self.host, self.port), timeout=2.0) as sock:
                    sock.settimeout(2.0)
                    self._set_status(True, "Connected to F1 Race Replay")
                    pending = b""
                    while not self._stop.is_set():
                        try:
                            chunk = sock.recv(65536)
                        except socket.timeout:
                            continue
                        if not chunk:
                            break
                        pending += chunk
                        if len(pending) > 4_000_000:
                            pending = pending[-2_000_000:]
                            split = pending.find(b"\n")
                            pending = pending[split + 1:] if split >= 0 else b""
                        while b"\n" in pending:
                            raw, pending = pending.split(b"\n", 1)
                            try:
                                payload = json.loads(raw)
                            except (ValueError, UnicodeDecodeError):
                                continue
                            if isinstance(payload, dict) and isinstance(payload.get("frame"), dict):
                                with self._lock:
                                    self._latest = {**payload, "received_at": datetime.now(timezone.utc).isoformat()}
            except OSError as exc:
                self._set_status(False, f"Waiting for localhost:{self.port} ({exc})")
            else:
                self._set_status(False, "Disconnected" if self._stop.is_set() else "Replay disconnected; reconnecting")
            self._stop.wait(2.0)
