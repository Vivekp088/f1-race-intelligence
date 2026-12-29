"""Run with python -m scripts.archive_audit PACK --out NEW_PRIVATE_FOLDER."""

import argparse
import csv
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from . import LOCK, ROOT, expect, open_db, pack_root, verify_pack, verify_site
from .history import history
from .mirrors import check_yaml
from .policy import fields, review_policy
from .supplements import calendar, entrants, geometry, layouts, tum
from .timing import reconcile


def output_folder(path):
    target = path.resolve()
    if target.is_relative_to(ROOT) or target.exists():
        raise ValueError("Choose a new output directory outside the checkout")
    return target


def audit(root):
    origins = verify_pack(root)
    verify_site()
    counts = review_policy(fields(root))
    tables = {"originals.csv": origins}
    summary = dict(snapshot=LOCK["reference_date"], repository=LOCK["site_revision"],
                   verified_files=1536, originals=len(origins), fields=counts)
    with open_db(root / "01-RaceData/Race-History.sqlite") as db:
        summary["history"] = history(root / "01-RaceData", db)
        summary["tum_timing"] = tum(root, db)
        summary["f1db"] = entrants(root / "03-F1DB")
        summary["layouts"] = layouts(root)
        summary["geometry"] = geometry(root)
        summary["schedule"], tables["schedule-review.csv"] = calendar(root / "06-Calendar", db)
        timing, supplement, events, exceptions, patches = reconcile(root, db)
        summary.update(timing=timing, openings=supplement)
        tables.update({"sessions.csv": events, "timing-review.csv": exceptions, "opening-review.csv": patches})
    expect((supplement["rows"], supplement["new_keys"], supplement["matched"]), (527, 446, 527), "opening overlay")
    return summary, tables


def run(pack, destination, *, expand_yaml=False):
    target = output_folder(destination)
    with pack_root(pack.resolve()) as root:
        summary, tables = audit(root)
        if expand_yaml:
            summary["yaml_expansion"] = check_yaml(root / "03-F1DB")
    target.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=target.parent) as temp:
        folder = Path(temp)
        for name, records in tables.items():
            with (folder / name).open("w", encoding="utf-8", newline="") as stream:
                writer = csv.DictWriter(stream, fieldnames=records[0].keys(), lineterminator="\n")
                writer.writeheader()
                writer.writerows(records)
        (folder / "summary.json").write_text(json.dumps(summary, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        folder.rename(target)
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pack", type=Path, help="Pinned ZIP or unzipped folder containing SHA256SUMS.txt")
    parser.add_argument("--out", required=True, type=Path, help="New private folder outside the repository")
    parser.add_argument("--check-yaml", action="store_true", help="Re-expand entrants with optional PyYAML")
    args = parser.parse_args()
    try:
        summary = run(args.pack, args.out, expand_yaml=args.check_yaml)
    except (ValueError, OSError, KeyError, ModuleNotFoundError) as exc:
        parser.error(str(exc))
    print(json.dumps(summary, indent=2, sort_keys=True))
    print("Reference checks passed with documented exceptions. Keep CSV reports private.")


if __name__ == "__main__":
    main()
