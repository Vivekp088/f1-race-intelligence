"""Optional, local browser check. Run python -m scripts.checks.archive_pilot with Playwright installed."""

import argparse
import hashlib
import json
import os
import socket
import subprocess
import sys
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[2]
LOOPBACK = "127.0.0.1"


def serve(port: int):
    def local_only(event, args):
        if event in ("socket.connect", "socket.sendto", "socket.getaddrinfo"):
            address = args[0] if event == "socket.getaddrinfo" else args[1]
            host = address[0] if isinstance(address, tuple) else address
            if host not in (LOOPBACK, "localhost", "::1", None):
                raise OSError("Only loopback networking is enabled for this test")

    sys.addaudithook(local_only)
    from streamlit.web import cli

    sys.argv = [
        "streamlit",
        "run",
        "historical_archive_demo.py",
        "--server.port",
        str(port),
        "--server.address",
        LOOPBACK,
        "--server.headless",
        "true",
        "--server.fileWatcherType",
        "none",
        "--browser.gatherUsageStats",
        "false",
    ]
    cli.main()


@contextmanager
def fresh_server():
    with socket.socket() as sock:
        sock.bind((LOOPBACK, 0))
        port = sock.getsockname()[1]
    url = f"http://{LOOPBACK}:{port}/"
    env = dict(os.environ, STREAMLIT_GLOBAL_DEVELOPMENT_MODE="false")
    process = subprocess.Popen(
        [sys.executable, "-m", "scripts.checks.archive_pilot", "--serve", str(port)], cwd=ROOT, env=env
    )
    try:
        for _ in range(150):
            if process.poll() is not None:
                raise RuntimeError("Streamlit exited before the check")
            try:
                with urlopen(url + "_stcore/health", timeout=1) as response:
                    if response.read() == b"ok":
                        break
            except OSError:
                time.sleep(0.1)
        else:
            raise TimeoutError("Streamlit did not start")
        yield url
    finally:
        process.terminate()
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def check_download(data, race_id):
    from scripts.phase_b_validate import require

    require(data["race"]["race_id"], race_id, "snapshot race")
    if race_id == 833:
        require((len(data["results"]), data["recorded"], "comparison" in data), (23, 0, False), "Britain")
    elif race_id == 1127:
        segment = data["comparison"]
        require(
            (segment["summary"]["gain_ms"], len(segment["pairs"]), data["classification"]["time"]),
            (5299, 15, "+0.725"),
            "Imola",
        )
    elif race_id == 1148:
        result = data["classification"]
        require(
            (data["recorded"], data["result_laps"], result["car"], result["status"], len(data["timed_laps"])),
            (1128, 1071, "27", "Disqualified", 57),
            "Bahrain",
        )


def exercise(browser, url, width):
    from playwright.sync_api import expect

    errors = []
    hashes = {}

    def route(request):
        if request.request.url.startswith((url, "blob:", "data:")):
            request.continue_()
        else:
            errors.append("external request")
            request.abort()

    mobile = width < 600
    with browser.new_context(
        viewport={"width": width, "height": 844 if mobile else 980},
        is_mobile=mobile,
        has_touch=mobile,
        accept_downloads=True,
        service_workers="block",
    ) as context:
        context.route("**/*", route)
        page = context.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("response", lambda response: errors.append(response.status) if response.status >= 400 else None)
        page.goto(url)
        for rid, label, evidence in (
            (833, "Britain 1950", "Results only."),
            (1127, "Imola 2024", "Lando Norris gained 5.299 s"),
            (1148, "Bahrain 2025", "Disqualified · 57 timed laps · 0 result laps"),
        ):
            if rid != 833:
                button = page.get_by_role("button", name=label)
                if mobile:
                    button.tap()
                else:
                    button.click()
            expect(page.get_by_text(evidence, exact=False)).to_be_visible(timeout=20000)
            expect(page.locator('[data-testid="stException"]')).to_have_count(0)
            if rid == 1127:
                expect(page.get_by_text("+0.725 s", exact=True)).to_be_visible()
                expect(
                    page.locator('[data-testid="stVegaLiteChart"] canvas, .vega-embed canvas, .vega-embed svg').first
                ).to_be_attached(timeout=15000)
            if page.evaluate(
                "document.documentElement.scrollWidth > innerWidth || "
                "document.querySelector('[data-testid=stMain]').scrollWidth > innerWidth"
            ):
                raise ValueError(f"Horizontal overflow in race {rid} at {width}px")
            active = page.locator(f".st-key-download_{rid}")
            with page.expect_download() as download:
                active.get_by_role("button", name="Save local snapshot").click()
            failure = download.value.failure()
            if failure:
                raise RuntimeError(f"Download for {rid} at {width}px failed ({failure})")
            content = download.value.path().read_bytes()
            check_download(json.loads(content), rid)
            hashes[rid] = hashlib.sha256(content).hexdigest()
        page.get_by_role("button", name="Britain 1950").click()
        expect(page.get_by_text("Results only.", exact=False)).to_be_visible()
        expect(page.get_by_text("Disqualified", exact=False)).to_have_count(0)
        expect(page.get_by_role("slider")).to_have_count(0)
    if errors:
        raise RuntimeError(f"Browser errors at {width}px {errors}")
    return hashes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", help="Optional path to a local Chromium executable")
    parser.add_argument("--serve", type=int, help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.serve:
        return serve(args.serve)
    from playwright.sync_api import sync_playwright
    from services.local_archive import LocalArchive
    from scripts.phase_b_validate import cases, require

    with LocalArchive(verify_snapshot=True) as archive:
        cases(archive)
    baseline = None
    with sync_playwright() as pw:
        for width in (1180, 1180, 390, 320):
            with fresh_server() as url, pw.chromium.launch(executable_path=args.chromium) as browser:
                hashes = exercise(browser, url, width)
                if baseline is None:
                    baseline = hashes
                require(hashes, baseline, "snapshots after restart")
                print(f"PASS {browser.version} {width}px, 3 downloads", flush=True)
    print(json.dumps(baseline, indent=2))


if __name__ == "__main__":
    main()
