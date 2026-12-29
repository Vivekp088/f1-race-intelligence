"""Record the exact candidate tree, all three payload parts, credit, and private-build boundaries."""

import argparse
import csv
import gzip
import hashlib
import json
from pathlib import Path
from urllib.parse import unquote, urlparse
from html.parser import HTMLParser

from ..history_inputs import digest, expect, read_json
from ..race_context import CREDIT, OPTIONAL
from ..history_export import FOLDER, PIN, RELEASE, SCHEMAS, BUDGET, encode


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = set()

    def handle_starttag(self, tag, attrs):
        for name, url in attrs:
            if name in ("href", "src") and url:
                self.urls.add(url)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("dist", type=Path)
    p.add_argument("inventory", type=Path)
    args = p.parse_args()
    root = args.dist.resolve()
    history = root / "data" / FOLDER
    manifest = read_json(history / "manifest.json")
    expect(
        (manifest["sha256"], manifest["source"], manifest["license"]),
        (PIN, RELEASE, "https://creativecommons.org/licenses/by/4.0/"),
        "credit",
    )
    fields = {k: sorted(v) for k, v in SCHEMAS.items()}
    if "context" in manifest:
        expect(manifest["context"], CREDIT, "reviewed context sources")
        for kind, key in OPTIONAL.items():
            fields[kind] = sorted(SCHEMAS[kind] | {key})
    expect(manifest["fields"], fields, "field list")
    expect(read_json(root / "lab-releases.json"), [], "no engineering releases")
    expect([p.name for p in (root / "labs").rglob("*") if p.is_file()], ["index.html"], "countdown only")
    expect((root / "robots.txt").read_text().strip(), "User-agent: *\nDisallow: /", "staging robots")
    checked, html, total = set(), 0, 0
    tree = {}
    for path in sorted(root.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(root).as_posix()
        if (
            path.is_symlink()
            or rel.startswith("qa-")
            or path.suffix in {".sqlite", ".zip", ".db", ".pdf", ".ipynb", ".parquet", ".pkl", ".py"}
        ):
            raise ValueError("Unexpected staging asset " + rel)
        if path.suffix == ".html":
            text = path.read_text(encoding="utf8")
            for pattern in [
                "vp-analytics-consent",
                "clarity.ms/tag",
                "googletagmanager.com/gtag/js",
                "@@INDEX@@",
                "@@FOLDER@@",
                "Disabled for QA",
            ]:
                expect(pattern in text, False, rel + " " + pattern)
            if rel in {"assets/evolution/assembly.html", "assets/evolution/compounds.html"}:
                expect(text.startswith("<section"), True, "HTML fragment")
            else:
                html += 1
                expect('content="noindex,nofollow"' in text, True, rel + " robots")
            if rel in {"history.html", "studio.html"}:
                links = Links()
                links.feed(text)
                for u in links.urls:
                    url = urlparse(u)
                    if not url.path or url.scheme or url.netloc:
                        continue
                    dest = path.parent / unquote(url.path)
                    if dest.is_dir():
                        dest /= "index.html"
                    expect(dest.is_file(), True, rel + " / " + u)
                    checked.add(dest)
        if path.is_relative_to(history) and path.name != "manifest.json":
            name = path.relative_to(history).as_posix()
            raw = gzip.decompress(path.read_bytes())
            expect(hashlib.sha256(raw).hexdigest(), manifest["files"][name], "checksum " + name)
            kind = "season" if "/" not in name else "names" if name.endswith("names.gz") else "event"

            obj = json.loads(raw)
            expect(sorted(obj), fields[kind], "exact fields")
            expect(encode(kind, obj), raw, "verified projection")
            if kind == "event":
                year = name.split("/")[0]
                cost = (
                    path.stat().st_size
                    + (history / (year + ".gz")).stat().st_size
                    + (history / year / "names.gz").stat().st_size
                )
                expect(cost <= BUDGET, True, "cold load")
                total += 1
        tree[rel] = (path.stat().st_size, digest(path))
    expect(total, 1172, "all event files")
    expect(sum(p.is_file() for p in history.rglob("*")), len(manifest["files"]) + 1, "payload inventory")
    with args.inventory.open("w", encoding="utf-8", newline="") as out:
        w = csv.writer(out)
        w.writerow(["path", "bytes", "sha256"])
        for name, (size, sha) in tree.items():
            w.writerow([name, size, sha])
    print(
        f"{len(tree)} files / {sum(r[0] for r in tree.values())} bytes / {html} noindex pages / {len(checked)} targets checked on history and studio"
    )
    print(f"Inventory SHA-256 {digest(args.inventory)}")
    print("No QA fixtures, archive ZIP, SQLite, analytics tags or Engineering Labs releases.")


if __name__ == "__main__":
    main()
