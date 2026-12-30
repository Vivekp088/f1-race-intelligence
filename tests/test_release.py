import json
from datetime import datetime, timedelta, timezone
from unittest.mock import patch
from html import unescape
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from scripts import series


class Series(unittest.TestCase):
    first = datetime(2027, 1, 6, 15, 45)

    def test_closed_until_first_launch(self):
        for early in (datetime(2027, 1, 1, 8), datetime(2027, 1, 2, 8), self.first - timedelta(seconds=1)):
            with self.subTest(early=early), self.assertRaises(ValueError):
                series.advance([], early)
        self.assertEqual(series.advance([], self.first), [
            {"id": key, "date": "2027-01-06"} for key in ("AERO-01", "AERO-02", "AERO-03")
        ])
        with TemporaryDirectory() as folder:
            out = Path(folder)
            series.materialize(out, (), lambda path: self.fail(path))
            self.assertFalse((out / "labs").exists())
        html = '<a href="labs/?lab=TEL-01">Lap delta</a>'
        self.assertIn('data-soon=', series.filter_html(html, ()))
        self.assertEqual(series.filter_html(html, ("TEL-01",)), html)
        self.assertFalse(series.permitted("car/?view=tunnel&amp;study=wake", ()))
        self.assertTrue(series.permitted("car/?view=tunnel#benchCar", ()))
        self.assertEqual(series.filter_html('<a href="labs/project.ipynb">Download</a>', ()), "")

    def test_exact_windows_and_no_catch_up(self):
        for wrong in (datetime(2027,1,5,8), self.first + timedelta(days=1), series.TARGETS[1]):
            with self.assertRaises(ValueError):
                series.advance([], wrong)
        rows = series.advance([], self.first)
        due = datetime(2027, 1, 8, 14, 45)
        for wrong in (self.first, due - timedelta(seconds=1), due + timedelta(days=1)):
            with self.assertRaises(ValueError):
                series.advance(rows, wrong)
        new = series.advance(rows, due)
        self.assertEqual([r["id"] for r in new[3:]], ["TEL-01", "TEL-02", "TEL-03"])
        for candidate, previous in [(new, []), ([], rows), (new[::-1], rows), (new[:1]*3, rows),
                                    (new[:-1], rows), (new[:1], []), (new, rows[:2])]:
            with self.subTest(candidate=candidate, previous=previous), self.assertRaises(ValueError):
                series.validate(candidate, due, previous)
        with self.assertRaises(ValueError):
            series.validate(new, due + timedelta(days=1), rows)
        self.assertEqual(series.validate(new, due + timedelta(days=1), new), series.ORDER[:6])

    def test_only_pull_requests_get_the_private_check_window(self):
        for event, ref, granted in [
            ("pull_request", "refs/pull/123/merge", True),
            ("pull_request", "refs/heads/main", False),
            ("push", "refs/heads/main", False),
            ("schedule", "refs/heads/main", False),
            ("workflow_dispatch", "refs/heads/main", False),
        ]:
            with patch.dict("os.environ", GITHUB_EVENT_NAME=event, GITHUB_REF=ref):
                self.assertEqual(series.reviewing_pr(), granted)
        with patch.dict("os.environ", {"GITHUB_EVENT_NAME": ""}):
            for args, granted in [
                (["scripts/build_site.py", "--private"], True),
                (["scripts/build_site.py", "--release"], False),
                (["scripts/series.py", "--private"], False),
            ]:
                with patch("sys.argv", args):
                    self.assertEqual(series.private_preview(), granted)
        with patch.dict("os.environ", {"GITHUB_EVENT_NAME": "push"}), patch(
            "sys.argv", ["scripts/build_site.py", "--private"]
        ):
            self.assertFalse(series.private_preview())
        check = datetime(2027, 1, 6, 20, 30, tzinfo=timezone.utc)
        planned = series.advance([], check, preflight=True)
        with self.assertRaises(ValueError):
            series.validate(planned, check, [])
        self.assertEqual(series.validate(planned, check + timedelta(minutes=15), []), series.ORDER[:3])

    def test_every_slot_and_stop(self):
        from scripts.wayfinding import QUEUE
        self.assertEqual(len(series.GROUPS), 12)
        self.assertEqual(len({label for label, _ in series.GROUPS}), 12)
        self.assertEqual(len(series.ORDER), 34)
        self.assertEqual(set(series.ORDER), set(QUEUE))
        self.assertEqual(len(set(series.ORDER)), 34)
        plan = (series.ROOT / "docs/labs/rollout.md").read_text(encoding="utf-8")
        rows = []
        for i, (label, keys) in enumerate(series.GROUPS):
            now = series.TARGETS[i]
            check = now - timedelta(minutes=15)
            post = now + timedelta(minutes=15)
            self.assertIn(f"| {i+1} | {now.date()} | {check:%H:%M} | {now:%H:%M} | {post:%H:%M} | "
                          f"{label} | {', '.join(keys)} |", plan)
            with self.assertRaises(ValueError):
                series.advance(rows, check - timedelta(seconds=1), preflight=True)
            with self.assertRaises(ValueError):
                series.advance(rows, post, preflight=True)
            prepared = series.advance(rows, check, preflight=True)
            with self.assertRaises(ValueError):
                series.validate(prepared, now - timedelta(seconds=1), rows)
            with self.assertRaises(ValueError):
                series.advance(rows, now - timedelta(seconds=1))
            new = series.advance(rows, now)
            self.assertEqual(prepared, new)
            self.assertEqual(new[:len(rows)], rows)
            self.assertEqual(new[len(rows):], [{"id": k, "date": now.date().isoformat()} for k in keys])
            for cut in range(1, len(keys)):
                with self.assertRaises(ValueError):
                    series.validate(new[:-cut], now)
            changed = new[:-1] + [dict(new[-1], date=(now.date() + timedelta(days=1)).isoformat())]
            with self.assertRaises(ValueError):
                series.validate(changed, now + timedelta(days=1))
            if rows:
                with self.assertRaises(ValueError):
                    series.validate(new, now, [dict(row, date="2027-01-04") for row in rows])
            rows = new
            ids = series.validate(rows, now)
            self.assertEqual(series.permitted("labs/project.ipynb", ids), i == 11)
            self.assertEqual(series.permitted("labs/?lab=DS-02", ids), i == 11)
        self.assertEqual(rows[-1]["date"], "2027-02-09")
        with self.assertRaises(ValueError):
            series.advance(rows, self.first + timedelta(days=36))

    def test_card_membership_and_garage_shortcuts(self):
        # Exercise every directory state in an offline checkout with no private source.
        rows = []
        for i, (_, keys) in enumerate(series.GROUPS):
            extra = {0: ["car"], 7: ["v6"]}.get(i, [])
            rows.append(json.dumps(["Old title", "Question", str(i), list(reversed(keys)) + extra]))
        fixture = "const paths = [\n" + ",\n".join(reversed(rows)) + "\n];\nconst byKey"
        ids = ()
        for i, (title, keys) in enumerate(series.GROUPS):
            ids += keys
            cards = series.card_groups(fixture, ids)
            self.assertEqual(len(cards), i + 1)
            self.assertEqual(cards[-1][0], title)
            self.assertEqual([k for card in cards for k in card[3] if "-" in k], list(ids))
            self.assertIn("car", cards[0][3])
            self.assertEqual(any("v6" in card[3] for card in cards), i >= 7)
        with self.assertRaises(ValueError):
            series.card_groups(fixture.replace("AERO-03", "DS-05"), ids)

    def test_waiting_cards_are_games_only(self):
        from html import escape
        self.assertEqual(set(series.RADIO), {title for title, _ in series.GROUPS})
        cards = [[title, "Test question", "image.webp", list(keys)] for title, keys in series.GROUPS]
        for lines in zip(*series.RADIO.values(), strict=True):
            self.assertEqual(len(set(lines)), 12)
        for opened in range(1, 13):
            html, replies = series.waiting_grid(cards, opened)
            self.assertEqual(html.count('class="task standby"'), 12 - opened)
            self.assertEqual(html.count("href="), 12 - opened)
            self.assertEqual(html.count('<a class="round-lock" href="../learn/play/?radio='), 12 - opened)
            self.assertNotRegex(html, r"radio-game|Play mini games|>[^<>]*[Mm]ini games")
            self.assertNotRegex(html, r"\?lab=|data-entry|download|ipynb|<button|<input")
            self.assertEqual(len(replies), 12 - opened)
            for i, (title, _) in enumerate(series.GROUPS, 1):
                slug = f"{i:02}"
                self.assertEqual(f'../learn/play/?radio={slug}' in html, i > opened)
                self.assertEqual(slug in replies, i > opened)
                if i > opened:
                    joke, reply = series.RADIO[title]
                    self.assertIn(escape(joke), html)
                    self.assertIn(f'id="round-{slug}"', html)
                    self.assertIn(f"Round {slug} · Coming soon", html)
                    self.assertEqual(replies[slug], [title, reply])

    def test_manifest_matches_current_artifact(self):
        from scripts import build_site
        out = build_site.build()
        self.assertEqual(json.loads((out / "lab-releases.json").read_bytes()), json.loads(series.LOG.read_bytes()))
        lab_files = {p.name for p in (out/"labs").iterdir()}
        page = (out/"labs/index.html").read_text(encoding="utf-8")
        self.assertNotIn("January 5, 2027", page)
        self.assertNotIn("three days", page)
        upcoming = series.next_group(series.RELEASED)
        if upcoming:
            self.assertIn(f"Next on the grid</small><strong>{upcoming[0]}</strong>", unescape(page))
        home = (out/"index.html").read_text(encoding="utf-8")
        games = (out/"learn/play/index.html").read_text(encoding="utf-8")
        opened = sum(keys[0] in series.RELEASED for _, keys in series.GROUPS)
        waiting = 12 - opened if opened else 0
        self.assertEqual(page.count('class="task standby"'), waiting)
        self.assertEqual('data-radio="' in games, bool(waiting))
        self.assertNotIn('data-radio="', home)
        for asset in ("lights-out.css", "lights-out.js"):
            self.assertEqual((out/"assets/evolution"/asset).exists(), bool(series.RELEASED))
            self.assertEqual(asset in home, bool(series.RELEASED))
            self.assertEqual(asset in page, bool(series.RELEASED))
        self.assertNotIn("data-destination=", page)
        if not series.RELEASED:
            self.assertNotIn("data-destination=", home)
            self.assertEqual(lab_files, {"index.html"})
            self.assertIn("pitPreview", page)
            self.assertNotIn("directory.js", page)
        else:
            latest = next(i for i, (_, keys) in enumerate(series.GROUPS, 1) if keys[-1] == series.RELEASED[-1])
            self.assertIn(f'data-destination="labs/#round-{latest:02}"', home)
            self.assertIn("directory.js", lab_files)
            self.assertEqual("bench.js" in lab_files, "TEL-01" in series.RELEASED)
            for filename in ("vehicle.js", "adapter.mjs", "lap.mjs", "studies.mjs", "decisions.mjs"):
                self.assertEqual(filename in lab_files, "AERO-03" in series.RELEASED)
            for filename in ("weekends.json", "science.js", "conditions.json", "conditions.mjs"):
                self.assertEqual(filename in lab_files, "DS-04" in series.RELEASED)
            self.assertEqual("incident.mjs" in lab_files, "OBS-03" in series.RELEASED)
            self.assertEqual("instruments.js" in lab_files, "PWR-04" in series.RELEASED)
            self.assertEqual("championship.mjs" in lab_files, "DS-01" in series.RELEASED)
            self.assertEqual("podium.mjs" in lab_files, "DS-02" in series.RELEASED)
            self.assertEqual(len([f for f in lab_files if f.endswith(".ipynb")]), 7 if not upcoming else 0)
