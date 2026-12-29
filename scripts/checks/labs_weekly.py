"""Check the weekly lab inventory and optionally bind browser evidence to the local build.

This only reads checked-out files. It never fetches upstream data, updates a
review date, publishes the site or treats a matching file as scientific review.
"""

import argparse
from collections import Counter
from graphlib import TopologicalSorter
from hashlib import sha256
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
ID = r"[A-Z]+-\d{2}"
WIDTHS = (320, 390, 768, 1024, 1280, 1440, 1920, 2560)
LAYOUTS = {(w, theme) for w in WIDTHS for theme in ("light", "dark")}
SCANS = {(390, "light"), (1440, "dark")}


def match_ids(expected, actual, label):
    delta = Counter(iter(actual))
    delta.subtract({key: 1 for key in expected})
    wrong = sorted(key for key, value in delta.items() if value)
    if wrong:
        raise ValueError(f"{label} has missing, extra or duplicate IDs: {', '.join(wrong)}")


def check_directory(rows, source):
    """Each module needs one definition and one home in the task directory."""
    def block(name):
        result = re.search(rf"^const {name}\s*=\s*\[(.*?)^\];", source, re.S | re.M)
        if not result:
            raise ValueError(f"Missing directory array {name}")
        return result[1]

    keys = set(rows) | {"car", "v6"}
    match_ids(keys, re.findall(r'\[\s*"([^"]+)"\s*,', block("catalog")), "Directory")
    groups = re.findall(r'\[([^\[\]]*)\]\s*\]', block("paths"))
    if len(groups) != 12:
        raise ValueError(f"Expected 12 task groups, found {len(groups)}")
    match_ids(keys, [key for group in groups for key in re.findall(r'"([^"]+)"', group)], "Task groups")


def inventory():
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    from scripts.wayfinding import LAB_GROUPS

    docs = ROOT / "docs/labs"
    tracker = (docs / "tracker.md").read_text(encoding="utf-8")
    rows = {}
    dependencies = {}
    for row in re.findall(rf"^\|({ID} .+)\|$", tracker, re.M):
        cells = [cell.strip() for cell in row.split("|")]
        key, name = cells[0].split(" · ", 1)
        if key in rows or len(cells) != 8 or not all(cells) or not name:
            raise ValueError(f"Incomplete or duplicate tracker entry for {key}")
        dependencies[key] = [] if cells[1] == "Foundation" else cells[1].split(", ")
        rows[key] = dict(name=name, requires=dependencies[key], model=cells[2], input=cells[3], limit=cells[4])
    if len(rows) != 34:
        raise ValueError(f"Expected 34 labs, found {len(rows)}")

    check_directory(rows, (ROOT / "site/labs/directory.js").read_text(encoding="utf-8"))
    # The two Garage workspaces use named controls. The other 32 open by ID.
    paths = {f"labs/?lab={key}": key for key in rows}
    paths.update({
        "car/?car=2025&view=tunnel": "AERO-02",
        "car/?car=2025&view=tunnel&study=forces": "AERO-01",
    })
    links = [href.split("#", 1)[0] for group in LAB_GROUPS.values() for _, href in group]
    match_ids(rows, [paths.get(link, link) for link in links if link in paths or "?lab=" in link], "Labs menu")

    source_text = (docs / "sources.md").read_text(encoding="utf-8").split("## Research by requirement", 1)[1]
    sources = {}
    for line in source_text.split("\n## ", 1)[0].splitlines():
        if line.startswith("|"):
            _, keys, *detail = line.split("|")
            for key in re.findall(ID, keys):
                if key in sources or not detail or not detail[0].strip():
                    raise ValueError(f"Check the research entry for {key}")
                sources[key] = detail[0].strip()
    match_ids(rows, sources, "Research register")
    ordered = {}
    for key in TopologicalSorter(dependencies).static_order():
        if key not in rows:
            raise ValueError(f"Unknown prerequisite {key}")
        ordered[key] = dict(rows[key], review=sources[key])
    return ordered


def check_route(key, record, build, cache):
    if record["route"] != f"labs/?lab={key}" or not record["title"].strip():
        raise ValueError("Wrong route or missing title")
    for field in ("errors", "external", "missing", "issues"):
        if record[field] != []:
            raise ValueError(f"Browser reported {field}")
    pairs = []
    for case in record["tests"]:
        if case["x"] != 0 or any(case[k] != [] for k in ("clip", "lost", "small")):
            raise ValueError(f"Layout failure at {case['w']}px in {case['theme']}")
        pairs.append((case["w"], case["theme"]))
    if len(pairs) != len(LAYOUTS) or set(pairs) != LAYOUTS:
        raise ValueError("Missing or duplicate layout")
    if len(record["scans"]) != 2 or set(map(tuple, record["scans"])) != SCANS:
        raise ValueError("Incomplete accessibility scans")
    assets = record["assets"]
    required = {"labs/index.html", "labs/directory.js"}
    if key in {"AERO-01", "AERO-02"}:
        required.add("assets/evolution/rig.mjs")
    if not required.issubset(assets):
        raise ValueError("Missing lab files in the browser trace")
    for relative, digest in assets.items():
        path = (build / relative).resolve()
        if not path.is_relative_to(build) or not path.is_file():
            raise ValueError(f"Invalid or missing asset {relative}")
        if path not in cache:
            cache[path] = sha256(path.read_bytes()).hexdigest()
        if cache[path] != digest:
            raise ValueError(f"Stale report for {relative}")
    return {
        "layouts": len(pairs),
        "scans": len(record["scans"]),
        "artifacts": dict(sorted(assets.items())),
        "review_notes": sorted({s for t in record["tests"] for field in ("low", "warn") for s in t[field]}),
    }


def run(layouts=None, build=ROOT / "dist/pages"):
    rows = inventory()
    if layouts is None:
        return rows
    cache = {}
    for key, entry in rows.items():
        try:
            report = layouts / f"labs_lab_{key}.json"
            entry["browser"] = check_route(key, json.loads(report.read_bytes()), build.resolve(), cache)
        except (OSError, KeyError, TypeError, ValueError, AttributeError) as exc:
            entry["blocked"] = str(exc)
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--layouts", type=Path, help="Output from scripts/checks/responsive.cjs")
    parser.add_argument("--build", type=Path, default=ROOT / "dist/pages")
    parser.add_argument("--json", action="store_true", help="Emit review inputs and evidence for each ID")
    args = parser.parse_args()
    try:
        rows = run(args.layouts, args.build)
    except (OSError, KeyError, IndexError, ValueError) as exc:
        parser.error(str(exc))
    if args.json:
        print(json.dumps(rows, indent=2, ensure_ascii=False))
    else:
        for key, entry in rows.items():
            status = "inventory only"
            if "blocked" in entry:
                status = "BLOCKED · " + entry["blocked"]
            if "browser" in entry:
                notes = entry["browser"]["review_notes"]
                status = "16 layouts · 2 scans" + (f" · review {notes}" if notes else "")
            print(f"{key}  {status}  {entry['name']}")
        print("Independent source and numerical review still required for every ID.")
    return int(any("blocked" in entry for entry in rows.values()))


if __name__ == "__main__":
    raise SystemExit(main())
