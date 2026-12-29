from pathlib import Path
from scripts.sector_bests import records, fastest


def test_race_sector_identity_and_ties():
    race = {"id": 42, "year": 2026, "drivers": [["AAA", 1], ["BBB", 2]]}
    rows = [
        [1, 6, 60000, 20000, 20000, 20000],
        [2, 5, 60400, 19000, 20000, 21400],
        [1, 7, 60000, 1000, 1000, 1000],  # corrupt sum
        [2, 7, 57777, 12000, None, 21000],
        [8, 3, 58000, 19000, 19000, 20000],  # no matching driver
    ]
    a, b, c = fastest(race, rows)["best"]
    assert a == {"ms": 19000, "drivers": {"BBB": 5}}
    assert b["drivers"] == {"AAA": 6, "BBB": 5}
    assert c["drivers"] == {"AAA": 6}
    assert fastest(race, rows[2:])["best"] == [None] * 3


def test_all_reference_layouts_and_season_fallbacks():
    entries = records(Path(__file__).parents[1] / "site")
    assert len(entries) == len({row["key"] for row in entries}) == 28
    for record in entries:
        key = record["key"]
        assert record["year"] == (2021 if key in (75, 5) else 2025 if key in (63, 149, 6) else 2026)
        assert all(part["ms"] > 0 and part["drivers"] for part in record["best"])
    assert [list(s["drivers"]) for s in entries[0]["best"]] == [["HAM"], ["PIA"], ["RUS"]]
