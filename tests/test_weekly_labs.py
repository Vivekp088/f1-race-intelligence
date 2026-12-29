"""An inventory is not a substitute for fresh per-module browser evidence."""

from hashlib import sha256

import pytest

from scripts.checks import labs_weekly as review


def test_module_coverage_and_order():
    rows = review.run()
    assert len(rows) == 34
    seen = set()
    for key, row in rows.items():
        assert row["review"] and row["limit"] and row["model"] and row["input"]
        assert set(row["requires"]) <= seen
        assert "browser" not in row
        seen.add(key)
    with pytest.raises(ValueError, match="TEL-01, TEL-02"):
        review.match_ids({"TEL-01", "TEL-02"}, ["TEL-02", "TEL-02"], "test")


def test_task_directory_and_definitions_are_checked_separately():
    rows = review.run()
    source = (review.ROOT / "site/labs/directory.js").read_text(encoding="utf-8")
    with pytest.raises(ValueError, match="Task groups.*TEL-01, TEL-02"):
        review.check_directory(rows, source.replace('["TEL-01", "TEL-02"', '["TEL-02", "TEL-02"'))
    with pytest.raises(ValueError, match="Directory.*TEL-01, TEL-02"):
        review.check_directory(rows, source.replace('"TEL-01"', '"TEL-02"', 1))


def test_missing_reports_block_all_modules(tmp_path):
    rows = review.run(tmp_path)
    assert len(rows) == 34 and all("blocked" in r for r in rows.values())


@pytest.fixture
def evidence(tmp_path):
    (tmp_path / "labs").mkdir()
    assets = {}
    for name in ("labs/index.html", "labs/directory.js"):
        (tmp_path / name).write_bytes(name.encode())
        assets[name] = sha256(name.encode()).hexdigest()
    return dict(
        route="labs/?lab=TEL-02", title="Braking zones", assets=assets,
        tests=[dict(w=w, theme=t, x=0, lost=[], clip=[], small=[], warn=[], low=[]) for w, t in review.LAYOUTS],
        scans=list(review.SCANS), errors=[], external=[], missing=[], issues=[],
    )


def test_reports_bound_to_exercised_files(tmp_path, evidence):
    report = review.check_route("TEL-02", evidence, tmp_path, {})
    assert (report["layouts"], report["scans"]) == (16, 2)
    (tmp_path / "labs/directory.js").write_text("changed", encoding="utf-8")
    with pytest.raises(ValueError, match="Stale report"):
        review.check_route("TEL-02", evidence, tmp_path, {})


@pytest.mark.parametrize("defect", ["route", "duplicate", "overflow", "missing", "scan", "issues", "path"])
def test_defects_block_a_pass(tmp_path, evidence, defect):
    if defect == "route":
        evidence["route"] = "labs/?lab=TEL-01"
    elif defect == "duplicate":
        evidence["tests"][1] = evidence["tests"][0]
    elif defect == "overflow":
        evidence["tests"][0]["x"] = 6
    elif defect == "scan":
        evidence["scans"].pop()
    elif defect == "path":
        evidence["assets"]["../outside"] = "invalid"
    else:
        evidence[defect].append("defect")
    with pytest.raises(ValueError):
        review.check_route("TEL-02", evidence, tmp_path, {})
