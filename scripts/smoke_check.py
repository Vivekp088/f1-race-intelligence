"""Cross-platform Streamlit process and HTTP health smoke check.

This does not verify provider connectivity or authenticated live timing.
"""
from __future__ import annotations
import os
from pathlib import Path
import socket
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]


def free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def main() -> int:
    port = free_port()
    command = [
        sys.executable, "-m", "streamlit", "run", str(ROOT / "app.py"),
        "--server.headless=true", "--server.address=127.0.0.1",
        f"--server.port={port}", "--browser.gatherUsageStats=false",
    ]
    env = dict(os.environ)
    env["STREAMLIT_SERVER_FILE_WATCHER_TYPE"] = "none"
    process = subprocess.Popen(command, cwd=ROOT, env=env,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        deadline = time.monotonic() + 55
        url = f"http://127.0.0.1:{port}/_stcore/health"
        while time.monotonic() < deadline:
            if process.poll() is not None:
                print(f"FAIL: Streamlit exited with code {process.returncode}.", file=sys.stderr)
                return 1
            try:
                with urlopen(url, timeout=2) as response:
                    if response.status == 200 and response.read(100).strip() == b"ok":
                        print(f"PASS: Streamlit health endpoint {url}")
                        return 0
            except (URLError, OSError):
                time.sleep(0.5)
        print("FAIL: Streamlit did not become healthy after 55 seconds.", file=sys.stderr)
        return 1
    finally:
        process.terminate()
        try:
            process.wait(timeout=7)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=5)


if __name__ == "__main__":
    raise SystemExit(main())
