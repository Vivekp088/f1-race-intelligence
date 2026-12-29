"""Offline, read-only checks for the historical library's pinned research snapshot."""

import csv
import hashlib
import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "archive_audit"
LOCK = json.loads((DATA / "snapshot.json").read_text(encoding="utf-8"))


class Mismatch(ValueError):
    """The supplied evidence differs from the reviewed reference."""


def expect(actual, expected, label):
    if actual != expected:
        raise Mismatch(f"{label}: expected {str(expected)[:160]}, got {str(actual)[:160]}")


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def rows(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        yield from csv.DictReader(stream)


def read_json(path):
    return json.loads(path.read_bytes())


def assignment(path, name):
    # Site bundles contain multiple assignments. Never evaluate the JavaScript.
    prefix = f"window.{name}="
    values = [s.removeprefix(prefix).removesuffix(";") for s in path.read_text(encoding="utf-8").splitlines()
              if s.startswith(prefix)]
    expect(len(values), 1, name)
    return json.loads(values[0])


def unique(items, key, label):
    result = {}
    for row in items:
        k = key(row)
        if k in result:
            raise Mismatch(f"duplicate {label}: {k}")
        result[k] = row
    return result


@contextmanager
def open_db(path):
    db = sqlite3.connect(path.resolve().as_uri() + "?mode=ro&immutable=1", uri=True)
    try:
        db.execute("PRAGMA trusted_schema=OFF")
        db.execute("PRAGMA query_only=ON")
        expect(db.execute("PRAGMA integrity_check").fetchall(), [("ok",)], path.name)
        yield db
    finally:
        db.close()


@contextmanager
def pack_root(path):
    if path.is_dir():
        yield path
        return
    # Only the pinned ZIP can be extracted. Repacked copies can be checked as directories.
    expect(digest(path), LOCK["pack_sha256"], "ZIP digest")
    with TemporaryDirectory() as folder, ZipFile(path) as z:
        z.extractall(folder)
        yield Path(folder) / "F1-Free-Data-Pack"


def verify_site():
    for member, expected in LOCK["site_sha256"].items():
        # Git checks text files out with CRLF on some Windows workstations.
        content = (ROOT / member).read_bytes().replace(b"\r\n", b"\n")
        expect(hashlib.sha256(content).hexdigest(), expected, member)


def verify_pack(root):
    manifest = root / "SHA256SUMS.txt"
    expect(digest(manifest), LOCK["manifest_sha256"], manifest.name)
    entries = manifest.read_text(encoding="utf-8").splitlines()
    expected = {name: sha for sha, name in (line.split("  ", 1) for line in entries)}
    expect(len(expected), 1535, "hashed files")
    actual = set()
    for file in root.rglob("*"):
        if file.is_symlink():
            raise Mismatch(f"unexpected symlink: {file.name}")
        if file.is_file() and file.name != ".DS_Store":
            actual.add(file.relative_to(root).as_posix())
    extra = actual ^ (expected.keys() | {manifest.name})
    if extra:
        raise Mismatch(f"unexpected or missing pack members: {sorted(extra)[:3]}")
    for name, sha in expected.items():
        expect(digest(root / name), sha, name)

    expect(digest(root / "Original-files.csv"), LOCK["inventory_sha256"], "original inventory")
    pins = {s["repository"]: s for s in LOCK["sources"]}
    inventory = unique(rows(root / "Original-files.csv"), lambda r: r["file"], "original")
    verified = dict.fromkeys(pins, 0)
    origins = []
    for name, row in inventory.items():
        owner, project, kind, ref, path = row["source"].removeprefix("https://github.com/").split("/", 4)
        repo = owner + "/" + project
        pin = pins[repo]
        expect((kind, ref, row["snapshot"]), ("blob", pin["ref"], LOCK["reference_date"]), name)
        content = (root / name).read_bytes()
        expect(len(content), int(row["bytes"]), name)
        # Git object identity only. SHA-256 above is independently pinned.
        oid = hashlib.sha1(b"blob %d\0" % len(content) + content, usedforsecurity=False).hexdigest()
        expect(oid, row["github_blob_sha"], name)
        verified[repo] += 1
        origins.append({**row, "sha256": expected[name],
                        "permalink": f"https://github.com/{repo}/blob/{pin['commit']}/{path}"})
    expect(verified, {k: v["originals"] for k, v in pins.items()}, "original counts")
    for pin in pins.values():
        expect(pin["notice"] in inventory, True, pin["repository"] + " notice")
    return origins
