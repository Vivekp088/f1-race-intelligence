from __future__ import annotations

import sqlite3

import pytest

from services.local_archive import (
    ArchiveNotConfiguredError,
    LocalArchive,
)


def make_archive(path):
    conn = sqlite3.connect(path)
    conn.executescript(
        """
        CREATE TABLE seasons (year INTEGER, url TEXT);
        CREATE TABLE circuits (circuitId INTEGER, name TEXT);
        CREATE TABLE races (raceId INTEGER, year INTEGER, round INTEGER, circuitId INTEGER, name TEXT, date TEXT);
        CREATE TABLE results (resultId INTEGER, raceId INTEGER, driverId INTEGER, constructorId INTEGER, position INTEGER, positionText TEXT, positionOrder INTEGER, laps INTEGER, time TEXT, statusId INTEGER);
        CREATE TABLE drivers (driverId INTEGER, forename TEXT, surname TEXT);
        CREATE TABLE status (statusId INTEGER, status TEXT);
        CREATE TABLE lap_times (raceId INTEGER, driverId INTEGER, lap INTEGER, time TEXT, milliseconds INTEGER);
        CREATE TABLE coverage (raceId INTEGER, clean_laps INTEGER);
        """
    )
    conn.executemany("INSERT INTO seasons VALUES (?, '')", [(1950,), (2024,), (2025,)])
    conn.execute("INSERT INTO circuits VALUES (1, 'Test Circuit')")
    conn.execute("INSERT INTO races VALUES (10, 2024, 7, 1, 'Imola Test', '2024-05-19')")
    conn.executemany("INSERT INTO drivers VALUES (?, ?, ?)", [(1, 'Lando', 'Norris'), (2, 'Max', 'Verstappen')])
    conn.executemany("INSERT INTO status VALUES (?, ?)", [(1, 'Finished'), (2, 'Disqualified')])
    conn.executemany("INSERT INTO results VALUES (?, 10, ?, 1, ?, ?, ?, ?, ?, ?)", [
        (1, 1, 2, '2', 2, 63, '+0.725', 1),
        (2, 2, None, 'D', 999, 57, None, 2),
    ])
    conn.executemany("INSERT INTO lap_times VALUES (10, ?, ?, ?, ?)", [
        (1, 1, '1:30.000', 90000), (1, 3, '1:31.000', 91000),
        (2, 1, '1:29.500', 89500), (2, 2, '1:29.700', 89700),
    ])
    conn.execute("INSERT INTO coverage VALUES (10, 4)")
    conn.commit(); conn.close()


def test_missing_archive_is_actionable():
    with pytest.raises(ArchiveNotConfiguredError, match="F1_ARCHIVE_SQLITE"):
        LocalArchive("/does/not/exist.sqlite")


def test_read_only_queries_and_preserves_gaps(tmp_path):
    path = tmp_path / "archive.sqlite"
    make_archive(path)
    with LocalArchive(path) as archive:
        assert archive.list_seasons() == (1950, 2024, 2025)
        race = archive.list_races(2024)[0]
        assert (race.result_rows, race.raw_laps, race.clean_laps) == (2, 4, 4)
        pairs = archive.compare_laps(10, 1, 2)
        assert [p.lap for p in pairs] == [1, 2, 3]
        assert pairs[1].left is None and pairs[1].right is not None
        assert pairs[2].right is None and pairs[2].left is not None
        view = archive.driver_race_view(10, 2)
        assert view.classification and view.classification.disqualified
        assert len(view.timed_laps) == 2
        with pytest.raises(sqlite3.OperationalError):
            archive._conn.execute("CREATE TABLE should_not_exist(x INTEGER)")


def test_phase_b_separates_classification_from_timed_laps(tmp_path):
    path = tmp_path / "archive.sqlite"
    make_archive(path)
    with LocalArchive(path) as archive:
        result = archive.classifications(10)[1]
        assert result.status == "Disqualified"
        assert result.laps == 57
        # Pace data remains queryable even though the official classification is DQ.
        assert len(archive.laps(10, 2)) == 2
