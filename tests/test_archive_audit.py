"""Offline Phase A tests. No API keys, private data or paid timing services in CI."""

import csv
import json
import os
import re
import sqlite3
import unittest
from collections import Counter, defaultdict
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from scripts.archive_audit import (
    DATA, LOCK, ROOT, Mismatch, assignment, open_db, pack_root, rows, unique, verify_pack, verify_site,
)
from scripts.archive_audit.__main__ import output_folder, run
from scripts.archive_audit.history import partition
from scripts.archive_audit.policy import review_policy
from scripts.archive_audit.review import review, review_rounds
from scripts.archive_audit.timing import classify, number_map, site_data


class ArchiveTests(unittest.TestCase):
    def test_calendar_rejects_a_unique_date_with_the_wrong_name(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.execute("CREATE TABLE races(raceId, name, date, round, year)")
        db.execute("INSERT INTO races VALUES(1, 'Other Grand Prix', '2024-04-21', 5, 2024)")
        row = dict(calendar_name="Chinese", day="2024-04-21", season=2024, candidate_race=1, candidate_round=5)
        with self.assertRaisesRegex(Mismatch, "unique event and date"):
            review_rounds(db, [row])

    def test_calendar_rejects_two_matching_events(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.execute("CREATE TABLE races(raceId, name, date, round, year)")
        db.executemany("INSERT INTO races VALUES(?, 'Mexico City Grand Prix', '2024-10-27', ?, 2024)",
                       [(1, 21), (2, 20)])
        row = dict(calendar_name="Mexican", day="2024-10-27", season=2024, candidate_race=2, candidate_round=20)
        with self.assertRaisesRegex(Mismatch, "unique event and date"):
            review_rounds(db, [row])

    def test_lock_is_complete(self):
        sources = LOCK["sources"]
        self.assertEqual([s["id"] for s in sources], list(range(1, 8)))
        self.assertEqual(sum(s["originals"] for s in sources), 328)
        self.assertEqual(len({s["repository"] for s in sources}), 7)
        for item in sources:
            self.assertRegex(item["commit"], "^[0-9a-f]{40}$")
            self.assertRegex(item["tree"], "^[0-9a-f]{40}$")
            self.assertTrue(item["license"] and item["notice"])

    def test_source_register(self):
        page = (ROOT / "docs/archive-audit/sources.md").read_text(encoding="utf-8")
        entries = [line.split("|") for line in page.splitlines() if re.match(r"^\| \d{2} \|", line)]
        self.assertEqual([int(row[1]) for row in entries], list(range(1, 50)))
        for pin, row in zip(LOCK["sources"], entries[:7], strict=True):
            self.assertIn(f'https://github.com/{pin["repository"]}/tree/{pin["commit"]}', row[2])
            self.assertEqual(int(row[3]), pin["originals"])
        checks = Counter(row[3].strip() for row in entries[7:])
        self.assertEqual((checks["JSON sample"], checks["Title only"], checks["API docs"]), (3, 2, 5))

    def test_summary_arithmetic(self):
        report = json.loads((ROOT / "docs/archive-audit/summary.json").read_text(encoding="utf-8"))
        self.assertEqual(report["repository"], LOCK["site_revision"])
        self.assertEqual(report["snapshot"], LOCK["reference_date"])
        h, t = report["history"], report["timing"]
        self.assertEqual(h["raw"], h["retained"] + h["exact_repeats"] + h["held_rows"])
        self.assertEqual(t["shared"], t["numeric"] + t["shared_null"])
        self.assertEqual(t["numeric"], t["equal"] + t["opening"] + t["later"])
        self.assertEqual(t["pack"], t["shared"] + t["pack_only"])
        self.assertEqual(t["site"], t["shared"] + t["site_only"])

    def test_pinned_archive_inputs(self):
        verify_site()
        catalog, sessions, openings = site_data()
        self.assertEqual(len(catalog), 93)
        self.assertEqual(sum(len(t[0]) for t in sessions.values()), 104280)
        self.assertEqual(sum(len(t[1]) for t in sessions.values()), 5422)
        self.assertEqual(sum(map(len, openings.values())), 527)

    def test_changed_manifest_rejected_before_import(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "SHA256SUMS.txt").write_text("new data", encoding="utf-8")
            with self.assertRaisesRegex(Mismatch, "SHA256SUMS"):
                verify_pack(root)

    def test_foreign_zip_rejected_without_extraction(self):
        with TemporaryDirectory() as tmp:
            file = Path(tmp) / "changed.zip"
            file.write_bytes(b"unknown")
            with self.assertRaisesRegex(Mismatch, "ZIP digest"), pack_root(file):
                self.fail("opened an untrusted archive")

    def test_report_must_stay_outside_checkout(self):
        with self.assertRaises(ValueError):
            output_folder(ROOT / "site" / "private-data")
        with TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                output_folder(Path(tmp))

    def test_read_only_database(self):
        with TemporaryDirectory() as tmp:
            file = Path(tmp) / "readonly.sqlite"
            sqlite3.connect(file).close()
            with open_db(file) as db, self.assertRaises(sqlite3.OperationalError):
                db.execute("CREATE TABLE forbidden (x)")

    def test_data_only_javascript(self):
        with TemporaryDirectory() as tmp:
            file = Path(tmp) / "bundle.js"
            file.write_text("window.example=[];runCode();", encoding="utf-8")
            with self.assertRaises(json.JSONDecodeError):
                assignment(file, "example")

    def test_duplicate_join_and_car_numbers_fail(self):
        with self.assertRaises(Mismatch):
            unique([(3, "A"), (3, "B")], lambda r: r[0], "round")
        for results in [[(1, 5), (2, 5)], [(1, 5), (1, 6)], [(1, None)]]:
            with self.assertRaises(Mismatch):
                number_map(results)

    def test_disputes_keep_every_version(self):
        a = (7, 1, 3, "1:00.000", 60000)
        b = (7, 1, 3, "1:00.001", 60001)
        self.assertEqual(partition([a, a]), ({(7, 1): a[2:]}, {}))
        for other in (b, (7, 1, 4, *a[3:]), (*a[:3], "60.000", 60000)):
            clean, held = partition([a, a, other])
            self.assertFalse(clean)
            self.assertEqual(held[(7, 1)], [a[2:], a[2:], other[2:]])

    def test_distinguish_nulls_and_absent_keys(self):
        archive = [101, 1, 70000]
        for left, right, expected in [
            (None, archive, "pack_only"), ([1, 1, None], None, "site_only"),
            ([1, 1, None], archive, "shared_null"), ([1, 1, 70000], archive, "equal"),
            ([1, 1, 70001], archive, "opening"), ([1, 2, 70001], [101, 2, 70000], "later"),
        ]:
            self.assertEqual(classify(left, right), expected)

    def test_field_review_is_closed_by_default(self):
        rules = list(rows(DATA / "fields.csv"))
        schema = defaultdict(set)
        for row in rules:
            schema[row["table"]].add(row["field"])
        self.assertEqual(review_policy(schema), {"public": 8, "local": 395, "hold": 139})
        with patch("scripts.archive_audit.policy.rows", return_value=rules):
            rules[0]["decision"] = "public"
            with self.assertRaisesRegex(Mismatch, "public scope"):
                review_policy(schema)

    def test_reject_unknown_fields(self):
        with self.assertRaisesRegex(ValueError, "unreviewed"):
            review_policy({"new": {"undocumented"}})


@unittest.skipUnless(os.environ.get("F1_AUDIT_PACK"), "External research snapshot was not provided")
class FullSnapshotTests(unittest.TestCase):
    def test_follow_up_reproduces_the_exception_groups(self):
        with pack_root(Path(os.environ["F1_AUDIT_PACK"])) as root:
            result = review(root)
        self.assertEqual(result["opening"]["exact"], 1087)
        self.assertEqual(result["opening"]["exact_with_site_opening"], 0)
        self.assertEqual(result["missing"]["same_duration_one_lap_earlier"], 15)
        self.assertEqual(result["missing"]["site_only_blank"], 307)
        self.assertEqual(result["calendar"]["exact_date"], 32)
        self.assertEqual(result["map_bounds_checked"], 2)

    def test_full_snapshot(self):
        with TemporaryDirectory() as tmp:
            folder = Path(tmp) / "report"
            result = run(Path(os.environ["F1_AUDIT_PACK"]), folder)
            expected_summary = json.loads((ROOT / "docs/archive-audit/summary.json").read_text(encoding="utf-8"))
            expected_summary.pop("yaml_expansion")  # Optional independent check, run by the CLI.
            self.assertEqual(json.loads((folder / "summary.json").read_text(encoding="utf-8")), expected_summary)
            self.assertEqual(result["timing"]["equal"], 101922)
            self.assertEqual(result["history"]["held_rows"], 544)
            for name, expected in [("originals", 328), ("sessions", 93), ("timing-review", 3001),
                                   ("opening-review", 527), ("schedule-review", 33)]:
                with (folder / (name + ".csv")).open(encoding="utf-8", newline="") as stream:
                    self.assertEqual(len(list(csv.DictReader(stream))), expected)
            # Diagnostic comparison only. A timing match cannot supply a missing driver ID.
            exceptions = list(rows(folder / "timing-review.csv"))
            unlinked = {(r["race_id"], r["lap"]): r["archive_ms"] for r in exceptions
                        if r["identity_missing"] == "True"}
            other = {(r["race_id"], r["lap"]): r["site_ms"] for r in exceptions
                     if r["reason"] == "site_only" and r["car"] == "51"
                     and r["race_id"] in {"1188", "1190", "1191"}}
            self.assertEqual(len(unlinked), 182)
            self.assertEqual(unlinked.keys(), other.keys())
            differences = {key for key in unlinked if unlinked[key] != other[key]}
            self.assertEqual(differences, {(race, "1") for race in ("1188", "1190", "1191")})
            supplements = Counter()
            for row in rows(folder / "opening-review.csv"):
                if row["existing"] == "False":
                    supplements["new"] += 1
                elif not row["site_ms"]:
                    supplements["null"] += 1
                elif row["site_ms"] == row["supplement_ms"]:
                    supplements["equal"] += 1
                else:
                    supplements["changed"] += 1
            self.assertEqual(supplements, {"new": 446, "null": 16, "equal": 27, "changed": 38})
