"""The unit fixtures require no provider data. Point F1_ARCHIVE_SQLITE at the pack for T04."""

import os
import sqlite3
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

import pytest

from scripts.phase_b_validate import cases, sweep
from services.local_archive import (
    ArchiveError,
    ArchiveNotConfiguredError,
    ArchiveSchemaError,
    LocalArchive,
    paired_laps,
)

APP = Path(__file__).resolve().parents[1] / "historical_archive_demo.py"
snapshot = pytest.mark.skipif(not os.getenv("F1_ARCHIVE_SQLITE"), reason="External Phase A archive unavailable")


@pytest.fixture
def db_file(tmp_path):
    path = tmp_path / "archive #1 & 2.sqlite"
    with closing(sqlite3.connect(path)) as db:
        db.executescript("""
            CREATE TABLE seasons(year);
            INSERT INTO seasons VALUES(1950),(2024),(2025);
            CREATE TABLE circuits(circuitId,name);
            INSERT INTO circuits VALUES(1,'Test Circuit');
            CREATE TABLE races(raceId,year,round,circuitId,name,date);
            INSERT INTO races VALUES(10,2024,7,1,'Test GP','2024-05-19'),
                                    (11,1950,1,1,'Historic GP','1950-05-13');
            CREATE TABLE drivers(driverId,forename,surname);
            INSERT INTO drivers VALUES(1,'Driver','A'),(2,'Driver','B'),(3,'Driver','C');
            CREATE TABLE status(statusId,status);
            INSERT INTO status VALUES(1,'Finished'),(2,'Disqualified');
            CREATE TABLE results(resultId,raceId,driverId,number,constructorId,position,positionText,
                                 positionOrder,laps,time,statusId);
            INSERT INTO results VALUES(100,10,1,'1',1,1,'1',1,6,'9:00.000',1),
                                      (101,10,2,'27',2,2,'D',2,0,NULL,2),
                                      (102,10,3,'51',2,3,'3',3,2,NULL,1),
                                      (103,11,1,'1',1,1,'1',1,5,NULL,1),
                                      (104,11,1,'9',2,3,'3',3,3,NULL,1),
                                      (105,11,2,'2',1,2,'2',2,4,NULL,1);
            CREATE TABLE laps(raceId,driverId,lap,time,milliseconds);
            INSERT INTO laps VALUES(10,1,1,'1:30.000',90000),(10,2,1,'1:30.250',90250),
                                   (10,1,2,'1:31.000',91000),(10,2,2,'1:31.050',91050),
                                   (10,1,4,'1:31.000',91000),(10,2,5,'1:28.000',88000),
                                   (10,1,6,'1:29.000',89000),(10,2,6,NULL,NULL),
                                   (10,850,1,'1:25.000',85000);
            CREATE VIEW clean_laps AS SELECT * FROM laps;
            CREATE TABLE repeated_lap_keys(raceId,driverId,lap,kind);
            INSERT INTO repeated_lap_keys VALUES(10,1,5,'conflict'),(10,2,1,'exact');
            CREATE TABLE coverage(raceId,result_rows,raw_laps,clean_laps,conflicted_keys);
            INSERT INTO coverage VALUES(10,3,12,9,1),(11,3,0,0,0);
        """)
    return path


@pytest.fixture
def archive(db_file):
    with LocalArchive(db_file) as db:
        yield db


def test_no_archive(monkeypatch, tmp_path):
    for key in ("F1_RACE_ARCHIVE", "F1_ARCHIVE_SQLITE"):
        monkeypatch.delenv(key, raising=False)
    for path in (None, tmp_path, tmp_path / "missing.sqlite"):
        with pytest.raises(ArchiveNotConfiguredError, match="F1_ARCHIVE_SQLITE"):
            LocalArchive(path)
    assert not list(tmp_path.iterdir())


def test_incompatible_files(tmp_path, db_file):
    invalid = tmp_path / "invalid.sqlite"
    invalid.write_bytes(b"bad file")
    with pytest.raises(ArchiveSchemaError):
        LocalArchive(invalid)
    with pytest.raises(ArchiveError, match="snapshot"):
        LocalArchive(db_file, verify_snapshot=True)
    with closing(sqlite3.connect(db_file)) as db:
        db.execute("DROP VIEW clean_laps")
    with pytest.raises(ArchiveSchemaError):
        LocalArchive(db_file)


def test_read_only_archive(archive, db_file):
    before = db_file.read_bytes()
    assert archive.list_seasons() == (1950, 2024, 2025)
    assert archive.list_races(2024) == (archive.get_race(10),)
    assert not archive.list_races(2025)
    assert [r.race_id for r in archive.list_races()] == [11, 10]
    assert archive._conn.execute("PRAGMA query_only").fetchone() == (1,)
    with pytest.raises(sqlite3.OperationalError):
        archive._conn.execute("CREATE TABLE forbidden(x)")
    with pytest.raises(KeyError):
        archive.get_race(99)
    assert before == db_file.read_bytes()


def test_gap_conflict_null_and_delta(archive):
    pairs = archive.compare_laps(10, 1, 2)
    assert [p.lap for p in pairs] == [1, 2, 3, 4, 5, 6]
    assert [p.delta_ms for p in pairs] == [250, 50, None, None, None, None]
    assert pairs[2].left_issue == pairs[2].right_issue == "missing"
    assert pairs[3].right_issue == "missing"
    assert pairs[4].left_issue == "conflict"
    assert pairs[5].right_issue == "untimed"
    assert archive.segment_summary(10, 1, 2, 1, 2).gain_ms == 300
    assert archive.segment_summary(10, 2, 1, 1, 2).gain_ms == -300


@pytest.mark.parametrize("start,end,missing", [(1, 6, 4), (3, 3, 1), (7, 10, 4), (1, 8, 6)])
def test_incomplete_window_has_no_total(archive, start, end, missing):
    segment = archive.segment_summary(10, 1, 2, start, end)
    assert segment.missing_laps == missing
    assert segment.left_total_ms is segment.right_total_ms is segment.gain_ms is None


def test_invalid_or_mixed_selections(archive):
    for a, b in [(0, 3), (5, 1)]:
        with pytest.raises(ValueError):
            archive.segment_summary(10, 1, 2, a, b)
    with pytest.raises(ValueError, match="different"):
        archive.compare_laps(10, 2, 2)
    with pytest.raises(ValueError, match="same race"):
        paired_laps(archive.driver_race_view(10, 1), archive.driver_race_view(11, 2))


def test_disqualified_and_missing_identities(archive):
    event = archive.race_view(10)
    entry = event.driver(2)
    assert entry.classification.disqualified and entry.classification.laps == 0
    assert len(entry.timed_laps) == 4
    assert event.unassigned_laps == 1 and event.recorded == 8
    assert event.driver(3).classification.car == "51" and not event.driver(3).timed_laps
    with pytest.raises(KeyError):
        archive.laps(10, 850)
    assert not archive.laps(11, 2)


def test_shared_driver_uses_result_id(archive):
    race = archive.race_view(11)
    assert [e.classification.result_id for e in race.entries if e.ambiguous] == [103, 104]
    with pytest.raises(ValueError, match="Multiple results"):
        race.driver(1)


@pytest.mark.parametrize(
    "change",
    [
        "INSERT INTO laps VALUES(10,1,5,'1:30',90000)",
        "INSERT INTO laps VALUES(10,1,1,'1:31',91000)",
        "UPDATE coverage SET clean_laps=1 WHERE raceId=10",
        "UPDATE results SET resultId=100 WHERE resultId=101",
    ],
)
def test_inconsistent_clean_data_stops_instead_of_guessing(db_file, change):
    with closing(sqlite3.connect(db_file)) as db:
        db.execute(change)
        db.commit()
    with LocalArchive(db_file) as archive, pytest.raises(ArchiveSchemaError):
        archive.race_view(10)


def test_offline_configuration_error(monkeypatch):
    from streamlit.testing.v1 import AppTest

    monkeypatch.delenv("F1_ARCHIVE_SQLITE", raising=False)
    monkeypatch.delenv("F1_RACE_ARCHIVE", raising=False)
    app = AppTest.from_file(str(APP), default_timeout=15).run()
    assert not app.exception and not app.selectbox and "F1_ARCHIVE_SQLITE" in app.error[0].value


@snapshot
def test_full_selector():
    with LocalArchive(verify_snapshot=True) as archive:
        assert sweep(archive)["results_only"] == 357
        for rid, n in [(1188, 69), (1190, 56), (1191, 57)]:
            race = archive.race_view(rid)
            assert race.unassigned_laps == n
            assert race.driver(868).classification.car == "51"
            assert not race.driver(868).timed_laps
            with pytest.raises(KeyError):
                race.driver(850)


@snapshot
def test_three_races_after_reopen():
    reports = []
    with patch("socket.socket.connect", side_effect=AssertionError("unexpected connection")):
        for _ in range(2):
            with LocalArchive(verify_snapshot=True) as archive:
                reports.append(cases(archive))
    assert reports[0] == reports[1]


@snapshot
def test_offline_switches_clear_previous_results():
    from streamlit.testing.v1 import AppTest

    app = AppTest.from_file(str(APP), default_timeout=20)
    with patch("socket.socket.connect", side_effect=AssertionError("unexpected connection")):
        app.run()
        assert not app.exception and not app.error and len(app.selectbox[0].options) == 77
        assert not app.slider and len(app.selectbox) == 2 and "Results only" in app.info[0].value
        assert len(app.dataframe[0].value) == 23
        app.button[1].click().run()
        assert [x.value for x in app.metric][-3:] == ["+5.299 s", "15 / 15", "+0.725 s"]
        app.slider[0].set_range(52, 58).run()
        assert app.metric[-2].value == "7 / 7"
        app.selectbox[2].select(26407).run()
        assert not app.exception and app.slider[0].value == (1, 63)
        assert app.metric[-1].value == "+7.916 s"
        app.button[2].click().run()
        assert not app.exception and [x.value for x in app.metric][1:3] == ["1,128", "1,071"]
        assert "Disqualified · 57 timed laps · 0 result laps" in app.warning[0].value
        app.selectbox[2].select(26825).run()
        assert not app.exception and not app.warning and app.metric[-1].value == "1:35:39.435"
        # Austin 2023 retains a time in a disqualified result. Never describe it as a finishing gap.
        app.selectbox[0].select(2023).run()
        app.selectbox[1].select(1116).run()
        app.selectbox[2].select(26204).run()
        assert not app.exception and app.metric[-1].value == "Disqualified"
        assert not any("behind the winner" in x.value for x in app.markdown)
        app.selectbox[0].select(2026).run()
        app.selectbox[1].select(1190).run()
        app.selectbox[2].select(27721).run()
        assert not app.exception and len(app.selectbox) == 3 and not app.slider
        assert "56 timed laps lack a unique race entry" in app.warning[0].value
        assert "No timing can be assigned" in app.info[0].value
        app.selectbox[0].select(1950).run()
        assert not app.exception and not app.error and "Results only" in app.info[0].value
        assert not app.slider and not app.warning and len(app.selectbox) == 2
