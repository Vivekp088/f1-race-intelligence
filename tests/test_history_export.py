"""Exercise the optional projection and the read-only input boundary."""

import gzip
import hashlib
import json
import os
from pathlib import Path

import pytest

from scripts import history_export as h


def test_fail_closed_before_parsing(tmp_path):
    altered = tmp_path / "f1db.zip"
    altered.write_bytes(b"unknown input")
    with pytest.raises(ValueError, match="reviewed F1DB release"):
        h.load_source(altered)


def test_disallow_research_fields():
    event = {key: None for key in h.SCHEMAS["event"]}
    event.update(v=1, rows=[], timing={})
    for name in ("driverId", "dateOfBirth", "raceId", "clean_laps", "telemetry", "private_notes"):
        with pytest.raises(ValueError, match="permitted event fields"):
            h.encode("event", {**event, name: "restricted"})
    for extra in (["x"] * 10, ["x"] * 8 + [{"driverId": 9}]):
        with pytest.raises(ValueError, match="Unexpected result field"):
            h.encode("event", {**event, "rows": [extra]})
    for invalid in (0, False, -1, "10", {"private": True}):
        with pytest.raises(ValueError, match="Invalid time series"):
            h.encode("event", {**event, "timing": {"4": [invalid]}})


def test_ambiguous_and_opening_laps_are_not_filled():
    sample = {"9496": ([(22, 1, 90), (22, 2, 80), (22, 3, None), (22, 4, 70), (4, 2, 55)], [])}
    assert h.times(9496, sample, {}, {22, 4}) == {"22": [None, None, None, 70], "4": [None, 55]}
    assert h.times(None, sample, {}, {22}) == {}


@pytest.mark.skipif(not os.getenv("F1_HISTORY_CSV"), reason="needs reviewed independent CSV release")
def test_every_exported_projection(tmp_path):
    out = tmp_path / "check"
    years = h.export(Path(os.environ["F1_HISTORY_CSV"]), out)
    m = json.loads((out / "manifest.json").read_bytes())
    assert (len(years), m["events"], m["results"], m["sessions"]) == (77, 1172, 27797, 93)
    assert m["maxBytes"] <= 20480 and m["license"].endswith("/by/4.0/")
    assert len(m["files"]) == 1172 + 2 * 77
    assert {f.relative_to(out).as_posix() for f in out.rglob("*") if f.is_file()} == set(m["files"]) | {"manifest.json"}
    for name, sha in m["files"].items():
        raw = gzip.decompress((out / name).read_bytes())
        assert hashlib.sha256(raw).hexdigest() == sha
        obj = json.loads(raw)
        kind = "season" if "/" not in name else "names" if name.endswith("/names.gz") else "event"
        assert h.encode(kind, obj) == raw
        if kind == "event":
            assert (obj["session"] is None) == (not obj["timing"])
            assert not any(series[0] for series in obj["timing"].values())
            assert all(row[5] == "" or not row[5][0].isdigit() for row in obj["rows"] if row[0] == "DSQ")
