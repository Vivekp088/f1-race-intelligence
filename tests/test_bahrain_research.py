"""Reproduce the Bahrain comparison from the downloadable data embedded in the page."""

import json
from pathlib import Path


def test_bahrain_research():
    source = Path(__file__).resolve().parents[1] / "site/research/index.html"
    html = source.read_text(encoding="utf-8")
    rows = json.loads(html.split("const rows = ", 1)[1].split(";", 1)[0])
    assert [r[0] for r in rows] == list(range(36, 58))
    assert all(r[6:] == [None] * 3 for r in rows[2:])
    for row, expected in zip(rows[:2], [(204, 290, -116, 378), (118, 329, 20, 467)]):
        assert sum(row[2:5]) == row[1]
        assert sum(row[6:9]) == row[5]
        assert tuple(row[i + 4] - row[i] for i in (2, 3, 4, 1)) == expected
