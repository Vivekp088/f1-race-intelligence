"""Read-only adapter for the Phase B local F1 archive.

The adapter deliberately has no network fallback.  The archive is supplied by
the operator (normally with ``F1_ARCHIVE_SQLITE``) and is opened using SQLite's
read-only/immutable URI flags.  This keeps the offline demo deterministic and
prevents a dashboard query from changing the evidence database.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any, Iterable
from urllib.parse import quote
import os
import sqlite3


SOURCE_LABEL = "local Race-History.sqlite (read-only)"
REQUIRED_TABLES = {"seasons", "races", "results", "drivers", "status", "lap_times"}


class ArchiveError(RuntimeError):
    """Base error for a missing, invalid, or unusable local archive."""


class ArchiveNotConfiguredError(ArchiveError):
    """Raised when no archive path was supplied."""


class ArchiveSchemaError(ArchiveError):
    """Raised when the supplied SQLite file is not the expected archive."""


@dataclass(frozen=True)
class RaceSummary:
    race_id: int
    year: int
    round: int
    name: str
    date: str | None
    circuit: str | None
    source_label: str = SOURCE_LABEL
    result_rows: int | None = None
    raw_laps: int | None = None
    clean_laps: int | None = None


@dataclass(frozen=True)
class Classification:
    driver_id: int
    driver_name: str
    constructor_id: int | None
    position: int | None
    position_text: str | None
    laps: int | None
    time: str | None
    status: str | None
    disqualified: bool


@dataclass(frozen=True)
class Lap:
    driver_id: int
    lap: int
    milliseconds: int | None
    time: str | None


@dataclass(frozen=True)
class LapPair:
    lap: int
    left: Lap | None
    right: Lap | None
    delta_ms: int | None


@dataclass(frozen=True)
class DriverRaceView:
    race: RaceSummary
    classification: Classification | None
    timed_laps: tuple[Lap, ...]
    source_label: str = SOURCE_LABEL


@dataclass(frozen=True)
class LapSegmentSummary:
    """An auditable sum over a contiguous paired-lap segment."""

    start_lap: int
    end_lap: int
    left_driver_id: int
    right_driver_id: int
    comparable_laps: int
    missing_laps: int
    left_total_ms: int | None
    right_total_ms: int | None
    gain_ms: int | None


def default_archive_path() -> Path | None:
    """Return an explicitly configured archive path, if one exists."""

    configured = os.environ.get("F1_ARCHIVE_SQLITE") or os.environ.get("F1_RACE_ARCHIVE")
    return Path(configured).expanduser() if configured else None


class LocalArchive:
    """Small, parameterized, read-only query surface over the archive."""

    def __init__(self, path: str | os.PathLike[str] | None = None):
        selected = Path(path).expanduser() if path is not None else default_archive_path()
        if selected is None:
            raise ArchiveNotConfiguredError(
                "No local archive configured. Set F1_ARCHIVE_SQLITE to the supplied "
                "Race-History.sqlite file; the Phase B demo never downloads data."
            )
        if not selected.is_file():
            raise ArchiveNotConfiguredError(
                f"Archive not found: {selected}. Set F1_ARCHIVE_SQLITE to an existing SQLite file."
            )
        self.path = selected.resolve()
        uri = f"file:{quote(str(self.path), safe='/')}?mode=ro&immutable=1"
        try:
            self._conn = sqlite3.connect(uri, uri=True)
        except sqlite3.Error as exc:  # pragma: no cover - platform-specific error text
            raise ArchiveError(f"Could not open archive read-only: {self.path}: {exc}") from exc
        self._conn.row_factory = sqlite3.Row
        self._conn.execute("PRAGMA query_only = ON")
        self._validate_schema()

    def _validate_schema(self) -> None:
        names = {
            row[0]
            for row in self._conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            )
        }
        missing = REQUIRED_TABLES - names
        if missing:
            self.close()
            raise ArchiveSchemaError(
                f"Archive is missing required tables: {', '.join(sorted(missing))}"
            )

    def close(self) -> None:
        if getattr(self, "_conn", None) is not None:
            self._conn.close()
            self._conn = None

    def __enter__(self) -> "LocalArchive":
        return self

    def __exit__(self, *_: Any) -> None:
        self.close()

    def _rows(self, sql: str, params: Iterable[Any] = ()) -> list[sqlite3.Row]:
        return list(self._conn.execute(sql, tuple(params)))

    def list_seasons(self) -> tuple[int, ...]:
        """Return every locally available season, including seasons with gaps."""

        return tuple(row[0] for row in self._rows("SELECT year FROM seasons ORDER BY year"))

    def list_races(self, year: int | None = None) -> tuple[RaceSummary, ...]:
        where = "WHERE r.year = ?" if year is not None else ""
        params = (year,) if year is not None else ()
        rows = self._rows(
            f"""
            SELECT r.raceId, r.year, r.round, r.name, r.date,
                   c.name AS circuit,
                   (SELECT COUNT(*) FROM results WHERE raceId = r.raceId) AS result_rows,
                   (SELECT COUNT(*) FROM lap_times WHERE raceId = r.raceId) AS raw_laps,
                   cov.clean_laps
            FROM races r
            LEFT JOIN circuits c ON c.circuitId = r.circuitId
            LEFT JOIN coverage cov ON cov.raceId = r.raceId
            {where}
            GROUP BY r.raceId, r.year, r.round, r.name, r.date, c.name, cov.clean_laps
            ORDER BY r.year, r.round
            """,
            params,
        )
        return tuple(self._summary(row) for row in rows)

    def get_race(self, race_id: int) -> RaceSummary:
        rows = self._rows(
            """
            SELECT r.raceId, r.year, r.round, r.name, r.date, c.name AS circuit,
                   (SELECT COUNT(*) FROM results WHERE raceId = r.raceId) AS result_rows,
                   (SELECT COUNT(*) FROM lap_times WHERE raceId = r.raceId) AS raw_laps,
                   cov.clean_laps
            FROM races r
            LEFT JOIN circuits c ON c.circuitId = r.circuitId
            LEFT JOIN coverage cov ON cov.raceId = r.raceId
            WHERE r.raceId = ?
            """,
            (race_id,),
        )
        if not rows:
            raise KeyError(f"Race id {race_id} is not present in the local archive")
        return self._summary(rows[0])

    @staticmethod
    def _summary(row: sqlite3.Row) -> RaceSummary:
        return RaceSummary(
            race_id=int(row["raceId"]), year=int(row["year"]), round=int(row["round"]),
            name=row["name"], date=row["date"], circuit=row["circuit"],
            result_rows=row["result_rows"], raw_laps=row["raw_laps"], clean_laps=row["clean_laps"],
        )

    def classifications(self, race_id: int) -> tuple[Classification, ...]:
        rows = self._rows(
            """
            SELECT res.driverId, d.forename || ' ' || d.surname AS driver_name,
                   res.constructorId, res.position, res.positionText, res.laps, res.time,
                   s.status
            FROM results res
            LEFT JOIN drivers d ON d.driverId = res.driverId
            LEFT JOIN status s ON s.statusId = res.statusId
            WHERE res.raceId = ?
            ORDER BY COALESCE(res.positionOrder, 9999), res.resultId
            """,
            (race_id,),
        )
        return tuple(
            Classification(
                driver_id=int(r["driverId"]), driver_name=r["driver_name"] or f"Driver {r['driverId']}",
                constructor_id=r["constructorId"], position=r["position"], position_text=r["positionText"],
                laps=r["laps"], time=r["time"], status=r["status"],
                disqualified=(r["status"] or "").lower() == "disqualified",
            )
            for r in rows
        )

    def laps(self, race_id: int, driver_id: int) -> tuple[Lap, ...]:
        rows = self._rows(
            "SELECT driverId, lap, milliseconds, time FROM lap_times "
            "WHERE raceId = ? AND driverId = ? ORDER BY lap",
            (race_id, driver_id),
        )
        return tuple(Lap(int(r["driverId"]), int(r["lap"]), r["milliseconds"], r["time"]) for r in rows)

    def compare_laps(self, race_id: int, left_driver_id: int, right_driver_id: int) -> tuple[LapPair, ...]:
        """Align by lap number and retain missing laps on either side."""

        left = {lap.lap: lap for lap in self.laps(race_id, left_driver_id)}
        right = {lap.lap: lap for lap in self.laps(race_id, right_driver_id)}
        pairs = []
        for number in sorted(left.keys() | right.keys()):
            l, r = left.get(number), right.get(number)
            delta = None if l is None or r is None or l.milliseconds is None or r.milliseconds is None else r.milliseconds - l.milliseconds
            pairs.append(LapPair(number, l, r, delta))
        return tuple(pairs)

    def driver_race_view(self, race_id: int, driver_id: int) -> DriverRaceView:
        race = self.get_race(race_id)
        classification = next((item for item in self.classifications(race_id) if item.driver_id == driver_id), None)
        return DriverRaceView(race=race, classification=classification, timed_laps=self.laps(race_id, driver_id))

    def segment_summary(
        self, race_id: int, left_driver_id: int, right_driver_id: int, start_lap: int, end_lap: int
    ) -> LapSegmentSummary:
        """Sum paired lap times without treating the segment as final classification.

        ``gain_ms`` is positive when the left driver is faster (right total minus
        left total). Missing or untimed laps make the totals/gain ``None`` rather
        than being interpolated.
        """

        if start_lap > end_lap:
            raise ValueError("start_lap must be <= end_lap")
        pairs = [p for p in self.compare_laps(race_id, left_driver_id, right_driver_id)
                 if start_lap <= p.lap <= end_lap]
        comparable = [p for p in pairs if p.delta_ms is not None]
        missing = len(pairs) - len(comparable)
        left_total = sum(p.left.milliseconds for p in comparable) if not missing else None
        right_total = sum(p.right.milliseconds for p in comparable) if not missing else None
        gain = (right_total - left_total) if left_total is not None and right_total is not None else None
        return LapSegmentSummary(start_lap, end_lap, left_driver_id, right_driver_id,
                                 len(comparable), missing, left_total, right_total, gain)
