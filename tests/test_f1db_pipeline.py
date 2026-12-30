"""Offline F1DB archive pipeline regression tests: no external API required."""
from __future__ import annotations

import csv
import io
import os
import unittest
from unittest.mock import patch
import zipfile

from scripts.fetch_f1db_standings import (API, CSV_NAMES, fetch_bytes, read_csv_archive,
                                           normalize, source_release, generate)

def csv_text(rows):
    stream=io.StringIO()
    writer=csv.DictWriter(stream,fieldnames=list(rows[0]))
    writer.writeheader();writer.writerows(rows)
    return stream.getvalue()

def fixtures(last=2021):
    data={
        "drivers":[
            {"id":"driver_one","name":"Kimi Antonelli","fullName":"Andrea Kimi Antonelli","firstName":"Kimi","lastName":"Antonelli"},
            {"id":"driver_two","name":"Driver Two","fullName":"Driver Two","firstName":"Driver","lastName":"Two"},
        ],
        "constructors":[{"id":"ferrari","name":"Ferrari"},{"id":"mercedes","name":"Mercedes"}],
        "driver":[],"constructor":[],"results":[]
    }
    for year in range(2016,last+1):
        for rnd in [1,2]:
            for rank,(driver,team,p) in enumerate([
                ("driver_one","ferrari",30*rnd),("driver_two","mercedes",22*rnd)
            ],1):
                data["driver"].append({
                    "year":year,"round":rnd,"driverId":driver,"positionNumber":rank,
                    "positionText":str(rank),"points":p
                })
                data["results"].append({
                    "year":year,"round":rnd,"driverId":driver,"constructorId":team,
                    "positionNumber":rank
                })
                data["constructor"].append({
                    "year":year,"round":rnd,"constructorId":team,"positionNumber":rank,
                    "positionText":str(rank),"points":p+10*rnd
                })
    return data

def make_zip(tables):
    buf=io.BytesIO()
    with zipfile.ZipFile(buf,"w") as f:
        for alias,name in CSV_NAMES.items():
            f.writestr("f1db-csv/"+name,csv_text(tables[alias]))
    return buf.getvalue()

class F1DBTests(unittest.TestCase):
    def test_archive_reader_accepts_named_release_members_only(self):
        tables=fixtures()
        extracted=read_csv_archive(make_zip(tables))
        self.assertEqual(len(extracted["driver"]),len(tables["driver"]))
        self.assertEqual(extracted["driver"][0]["driverId"],"driver_one")

    def test_normalize_preserves_actual_round_scores_and_history_since_2021(self):
        snapshot=normalize(fixtures(),current=2021,release="v2021.2.0",
            fetched_at="2021-12-13T12:00:00Z")
        self.assertEqual(snapshot["start_season"],2016)
        self.assertEqual(snapshot["seasons"]["2016"]["drivers"]["history"],[])
        driver=snapshot["seasons"]["2021"]["drivers"]
        self.assertEqual(driver["round"],2)
        self.assertEqual(driver["rows"][0]["points"],60)
        self.assertEqual(driver["rows"][0]["name"], "Kimi Antonelli")
        self.assertNotIn("Andrea ", driver["rows"][0]["name"])
        self.assertEqual(driver["rows"][0]["wins"],2)
        self.assertEqual(driver["rows"][0]["teams"][0]["name"],"Ferrari")
        self.assertEqual([r["round"] for r in driver["history"]],[1,2])
        self.assertEqual(driver["history"][0]["rows"][0]["points"],30)
        self.assertEqual(snapshot["seasons"]["2021"]["constructors"]["history"][1]["rows"][0]["points"],80)
        self.assertEqual(snapshot["data_license"],"https://creativecommons.org/licenses/by/4.0/")

    def test_absent_archive_members_and_missing_years_are_rejected(self):
        with self.assertRaises(ValueError):
            read_csv_archive(b"garbage")
        tables=fixtures()
        tables["driver"]=[x for x in tables["driver"] if x["year"]!=2018]
        with self.assertRaisesRegex(ValueError,"2018"):
            normalize(tables,current=2021,release="test",fetched_at="2021-12-01T00:00:00Z")

    def test_scoped_github_auth_is_not_forwarded_to_download_hosts(self):
        requests = []

        class FakeResponse:
            status = 200

            def __enter__(self):
                return self

            def __exit__(self, *_args):
                return None

            def read(self, _size):
                return b"test"

        def fake_open(request, timeout):
            requests.append(request)
            self.assertEqual(timeout, 60)
            return FakeResponse()

        with patch.dict(os.environ, {"GITHUB_TOKEN": "safe-unit-test-token"}):
            with patch("scripts.fetch_f1db_standings.urlopen", side_effect=fake_open):
                self.assertEqual(fetch_bytes(API), b"test")
                self.assertEqual(fetch_bytes("https://github.com/f1db/f1db/releases/download/test/file.zip"), b"test")

        self.assertEqual(requests[0].get_header("Authorization"),
                         "Bearer safe-unit-test-token")
        self.assertIsNone(requests[1].get_header("Authorization"))

    def test_offseason_and_incomplete_opening_round_keep_last_year(self):
        data = fixtures(2026)
        def build():
            return generate(current=2027, get_release=lambda: ("fixture", make_zip(data)))
        self.assertEqual(build()["current_season"], 2026)
        more = fixtures(2027)
        for key in ("driver", "constructor", "results"):
            data[key].extend(r for r in more[key] if r["year"] == 2027 and r["round"] == 1)
        missing = data["constructor"].pop()
        self.assertEqual(build()["current_season"], 2026)
        data["constructor"].append(missing)
        data["results"].append(dict(data["results"][-1], driverId="unclassified", positionNumber=""))
        self.assertEqual(build()["current_season"], 2027)
        data["results"].extend(r for r in more["results"] if r["year"] == 2027 and r["round"] == 2)
        season = build()["seasons"]["2027"]
        self.assertEqual(season["drivers"]["rows"][0]["wins"], 1)
        self.assertEqual(season["constructors"]["round"], 1)

    def test_grid_and_standings_share_points_even_when_the_leader_did_not_win(self):
        import json
        from pathlib import Path
        from tempfile import TemporaryDirectory

        data = fixtures(2027)
        for row in data["results"]:
            row["driverNumber"] = "12"
            if row["year"] == 2027 and row["round"] == 2:
                row["positionNumber"] = 3 - row["positionNumber"]
        with TemporaryDirectory() as folder:
            path = Path(folder) / "seasons.json"
            path.write_text("{}")
            result = generate(current=2027, grid_path=path,
                              get_release=lambda: ("fixture", make_zip(data)))
            grid = json.loads(path.read_text())["2027"]
        standings = result["seasons"]["2027"]
        self.assertEqual(grid["winner"], {"driver": "Driver Two", "team": "Mercedes"})
        self.assertEqual(grid["drivers"][0]["name"], "Kimi Antonelli")
        self.assertFalse(grid["drivers"][0]["title"])
        for key, kind in (("drivers", "drivers"), ("teams", "constructors")):
            self.assertEqual([(x["id"], x["points"], len(x["wins"])) for x in grid[key]],
                             [(x["id"], x["points"], x["wins"]) for x in standings[kind]["rows"]])

    def test_release_asset_selects_verified_csv_archive(self):
        def fetch(url):
            if "/releases/latest" in url:
                return b'{"tag_name":"v2026.23.0","assets":[{"name":"f1db-csv.zip","browser_download_url":"https://example.test/f1db-csv.zip"}]}'
            return make_zip(fixtures(2026))
        tag,archive=source_release(fetch)
        self.assertEqual(tag,"v2026.23.0")
        self.assertTrue(archive.startswith(b"PK"))
        self.assertEqual(generate(get_release=lambda:(tag,archive),current=2026)["source_release"],tag)




class ReportRollOver(unittest.TestCase):
    def test_only_completed_grands_prix_advance_the_archive(self):
        import json
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from scripts.fetch_f1db_standings import REPORT_CSV

        data = fixtures(2027)
        data["drivers"].append(dict(data["drivers"][0], id="third", name="Third Driver"))
        for driver in data["drivers"]:
            driver["abbreviation"] = driver["id"][:3].upper()
        for rnd in (1, 2):
            for key in ("results", "driver"):
                data[key].append(dict(data[key][-2], year=2027, round=rnd, driverId="third",
                                      positionNumber=3, positionText="3"))
            data["results"][-1]["constructorId"] = "ferrari"
        for r in data["results"]:
            r.update(raceId=r["round"], positionDisplayOrder=r["positionNumber"],
                     positionText=str(r["positionNumber"]), gridPositionNumber=r["positionNumber"],
                     driverNumber=r["positionNumber"], time="1:20:30", laps=50,
                     points=0, reasonRetired="", timePenalty="", qualificationPositionText="",
                     gapMillis="", gap="", gridPositionText="")
        data["grid"] = [dict(r) for r in data["results"] if r["year"] == 2027]
        data["races"] = [dict(year=2027, round=n, id=n, date=f"2027-03-0{n}",
                              grandPrixId="example", circuitId="test", courseLength="5")
                         for n in (1, 2)]
        data["pits"] = [dict(year=2027, round=1, driverId="third", lap=25, timeMillis=22000)]
        data["fastest"] = [dict(year=2027, round=1, driverId="third", lap=15, timeMillis=81000)]
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "1.json").write_text("archive")
            def refresh():
                buf = io.BytesIO(make_zip(data))
                with zipfile.ZipFile(buf, "a") as archive:
                    for key, name in REPORT_CSV.items():
                        archive.writestr(name, csv_text(data[key]))
                generate(get_release=lambda: ("fixture", buf.getvalue()), current=2027, reports_path=root)
                return json.loads((root / "seasons.json").read_text())

            missing = data["results"].pop(-2)
            self.assertEqual(refresh(), [2026])
            data["results"].append(missing)
            pending = data["constructor"].pop()
            self.assertEqual(refresh(), [2026, 2027])
            self.assertFalse((root / "2027/2.json").exists())
            first = json.loads((root / "2027/1.json").read_text())
            self.assertEqual(first["drivers"][2]["stops"], [[25, None, 22, None, None]])
            self.assertEqual(first["drivers"][2]["fastest"], 81000)
            data["constructor"].append(pending)
            self.assertEqual(refresh(), [2026, 2027])
            self.assertEqual(len(json.loads((root / "2027/rounds.json").read_text())), 2)
            self.assertEqual((root / "1.json").read_text(), "archive")


if __name__ == "__main__":
    unittest.main()
