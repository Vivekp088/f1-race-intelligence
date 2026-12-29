"""Private race context checks. Optional local data never enters the public job."""

import gzip
import json
import os
from pathlib import Path

import pytest

from scripts import history_export as h
from scripts import race_context as c


def test_context_schema():
    base = {"direction": "CLOCKWISE", "outline": "M0 2L3 1", "point": [1, 2], "reading": None, "estimate": None}
    c.validate("event", {"context": base})
    for extra in (
        {"outline": "M1 2<script>"},
        {"private": 1},
        {"point": [91, 10]},
        {"reading": [1, 1, 3, 1]},
        {"estimate": [10, 30, 20, 21, 0]},
        {"estimate": [1, 2, 30, 10, 0]},
    ):
        with pytest.raises(ValueError):
            c.validate("event", {"context": base | extra})
    with pytest.raises(ValueError):
        c.validate("names", {"garage": [["A", "B", "C", [], [], [["Driver", "false"]]]]})


def test_calendar_uses_official_projection_and_rejects_disagreement():
    facts = json.loads((c.ROOT / "scripts/history_view/context-facts.json").read_text())
    meta = {"circuits-layouts": {}, "circuits": {}}
    rows = c.calendar(facts, meta)
    assert len(rows) == 24 and sum(len(r["starts"]) for r in rows) == 120
    assert rows[0]["starts"][-1] == ("Race", "2027-03-14T15:00:00Z")
    facts["calendar"]["1"][1]["Race"] = "2027-03-14T15:30:00Z"
    with pytest.raises(ValueError, match="UTC start"):
        c.calendar(facts, meta)


def test_layout_pin(tmp_path):
    f = tmp_path / "unknown.zip"
    f.write_bytes(b"other version")
    with pytest.raises(ValueError, match="circuit shapes"):
        c.layouts(f, {})


@pytest.mark.skipif(not os.getenv("F1_LAYOUTS") or not os.getenv("F1_HISTORY_CSV"), reason="private reference build")
def test_private_review(tmp_path):
    output = tmp_path / "review"
    schedule = []
    h.export(Path(os.environ["F1_HISTORY_CSV"]), output, Path(os.environ["F1_LAYOUTS"]), schedule=schedule)
    assert all(r["point"] for r in schedule)

    def read(name):
        return json.loads(gzip.decompress((output / (name + ".gz")).read_bytes()))

    contexts = {}
    outlines = {}
    groups = []
    for y in range(1950, 2027):
        groups.extend(read(f"{y}/names")["garage"])
        for n, *_ in read(str(y))["events"]:
            event = read(f"{y}/{n}")
            contexts[y, n] = event["context"]
            paths = outlines.setdefault(event["context"]["outline"], set())
            paths.add(event["layout"])
    assert len(contexts) == 1172 and all(x["point"] and x["outline"] for x in contexts.values())
    assert sum(len(ids) for ids in outlines.values()) == 160
    assert len(outlines) == 158
    assert [ids for ids in outlines.values() if len(ids) > 1] == [{"silverstone-5", "silverstone-6", "silverstone-7"}]
    assert contexts[2020, 15]["outline"] != contexts[2020, 16]["outline"]
    assert contexts[2026, 16]["outline"] == contexts[2017, 15]["outline"]
    assert contexts[2024, 5]["outline"] == contexts[2025, 2]["outline"]
    assert sum(c["reading"] is not None for c in contexts.values()) == 93
    assert sum(c["estimate"] is not None for c in contexts.values()) == 5
    assert len(groups) == 1925
    assert sum(len(r[-1]) for r in groups) == 3887
    assert sum(flag for *_, people in groups for _, flag in people) == 193
