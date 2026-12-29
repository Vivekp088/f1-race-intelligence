"""RaceData queries for the offline pilot. No HTTP client or provider fallback."""

from __future__ import annotations

import hashlib
import json
import os
import sqlite3
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path

# SHA256SUMS.txt in the reviewed pack. Only the pilot and acceptance suite require
# this exact snapshot. The adapter can also open small schema-compatible fixtures.
SNAPSHOT_SHA256 = "bb450299631d9afe7053ed7930373568d48fe7d0e3b8ef14d848cc66d18b4ebf"
LOCK = Path(__file__).resolve().parents[1] / "data/archive_audit/snapshot.json"
SOURCE_LABEL = "Local SQLite · read only"
REQUIRED = {
    "seasons": "year",
    "races": "raceId year round circuitId name date",
    "circuits": "circuitId name",
    "coverage": "raceId result_rows raw_laps clean_laps conflicted_keys",
    "results": "resultId raceId driverId number constructorId position positionText positionOrder laps time statusId",
    "drivers": "driverId forename surname",
    "status": "statusId status",
    "clean_laps": "raceId driverId lap milliseconds time",
    "repeated_lap_keys": "raceId driverId lap kind",
}


class ArchiveError(RuntimeError):
    """A local archive could not be used."""


class ArchiveNotConfiguredError(ArchiveError):
    """The operator must supply a local file."""


class ArchiveSchemaError(ArchiveError):
    """The SQLite file is incompatible or inconsistent."""


@dataclass(frozen=True)
class RaceSummary:
    race_id: int
    year: int
    round: int
    name: str
    date: str | None
    circuit: str | None
    result_rows: int
    raw_laps: int
    clean_laps: int
    conflicted_keys: int
    source_label: str


@dataclass(frozen=True)
class Classification:
    result_id: int
    driver_id: int
    car: str | None
    driver_name: str
    constructor_id: int | None
    position: int | None
    position_text: str | None
    laps: int | None
    time: str | None
    status: str | None

    @property
    def disqualified(self) -> bool:
        return self.position_text == "D" or (self.status or "").casefold() == "disqualified"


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
    left_issue: str | None
    right_issue: str | None


@dataclass(frozen=True)
class DriverRaceView:
    race: RaceSummary
    classification: Classification
    timed_laps: tuple[Lap, ...]
    conflicts: tuple[int, ...]
    ambiguous: bool

    @property
    def source_label(self) -> str:
        return self.race.source_label

    @property
    def last_lap(self) -> int:
        return max(self.timed_laps[-1].lap if self.timed_laps else 0, max(self.conflicts, default=0))


@dataclass(frozen=True)
class LapSegmentSummary:
    start_lap: int
    end_lap: int
    left_driver_id: int
    right_driver_id: int
    comparable_laps: int
    missing_laps: int
    left_total_ms: int | None
    right_total_ms: int | None
    gain_ms: int | None


def _issue(row: Lap | None, conflict: bool) -> str | None:
    if conflict:
        return "conflict"
    if row is None:
        return "missing"
    if row.milliseconds is None or row.milliseconds <= 0:
        return "untimed"
    return None


def paired_laps(left: DriverRaceView, right: DriverRaceView) -> tuple[LapPair, ...]:
    """Keep both-sided gaps and explicitly distinguish disputed keys from absent rows."""
    if left.race.race_id != right.race.race_id:
        raise ValueError("Choose entries from the same race")
    if left.ambiguous or right.ambiguous or left.classification.driver_id == right.classification.driver_id:
        raise ValueError("Choose two different, unambiguous entries")
    a = {row.lap: row for row in left.timed_laps}
    b = {row.lap: row for row in right.timed_laps}
    pairs = []
    for n in range(1, max(left.last_lap, right.last_lap) + 1):
        x, y = a.get(n), b.get(n)
        first = _issue(x, n in left.conflicts)
        second = _issue(y, n in right.conflicts)
        delta = None if first or second else y.milliseconds - x.milliseconds
        pairs.append(LapPair(n, x, y, delta, first, second))
    return tuple(pairs)


def summarize(left: DriverRaceView, right: DriverRaceView, start: int, end: int) -> LapSegmentSummary:
    """A positive gain means left was quicker. Only complete windows have totals."""
    if start < 1 or end < start:
        raise ValueError("Select a positive, ascending lap range")
    valid = [p for p in paired_laps(left, right)[start - 1 : end] if p.delta_ms is not None]
    missing = end - start + 1 - len(valid)
    a = sum(p.left.milliseconds for p in valid) if not missing else None
    b = sum(p.right.milliseconds for p in valid) if not missing else None
    return LapSegmentSummary(
        start,
        end,
        left.classification.driver_id,
        right.classification.driver_id,
        len(valid),
        missing,
        a,
        b,
        None if missing else b - a,
    )


@dataclass(frozen=True)
class RaceView:
    race: RaceSummary
    entries: tuple[DriverRaceView, ...]
    unassigned_laps: int

    @property
    def recorded(self) -> int:
        return sum(len(entry.timed_laps) for entry in self.entries)

    @property
    def result_laps(self) -> int | None:
        laps = [entry.classification.laps for entry in self.entries]
        return sum(laps) if laps and None not in laps else None

    def driver(self, driver_id: int) -> DriverRaceView:
        rows = [entry for entry in self.entries if entry.classification.driver_id == driver_id]
        if not rows:
            raise KeyError(f"No result for driver {driver_id} in race {self.race.race_id}")
        if len(rows) > 1:
            raise ValueError("Multiple results for this driver. Select a result ID.")
        return rows[0]


def default_archive_path() -> Path | None:
    configured = os.environ.get("F1_ARCHIVE_SQLITE") or os.environ.get("F1_RACE_ARCHIVE")
    return Path(configured).expanduser() if configured else None


def _snapshot_source(path: Path) -> str:
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != SNAPSHOT_SHA256:
            raise ArchiveError(
                "The archive differs from the reviewed snapshot. Check the original Race-History.sqlite."
            )
    lock = json.loads(LOCK.read_text(encoding="utf-8"))
    source = next(s for s in lock["sources"] if s["repository"] == "TracingInsights/RaceData")
    return f"{source['repository']} · {source['commit'][:10]} · {source['license']} · {lock['reference_date']}"


class LocalArchive:
    """One read-only connection per session of queries. No state shared between races."""

    def __init__(self, path: str | os.PathLike[str] | None = None, *, verify_snapshot: bool = False):
        selected = Path(path).expanduser() if path is not None else default_archive_path()
        if selected is None or not selected.is_file():
            raise ArchiveNotConfiguredError(
                "Archive unavailable. Set F1_ARCHIVE_SQLITE to the extracted 01-RaceData/Race-History.sqlite file."
            )
        self.path = selected.resolve()
        self._conn = None
        try:
            self.source = _snapshot_source(self.path) if verify_snapshot else SOURCE_LABEL
            self._conn = sqlite3.connect(self.path.as_uri() + "?mode=ro&immutable=1", uri=True)
            self._conn.execute("PRAGMA trusted_schema=OFF")
            self._conn.execute("PRAGMA query_only=ON")
            # Validate the view as well as the tables before the first selector renders.
            for name, columns in REQUIRED.items():
                self._conn.execute(f"SELECT {', '.join(columns.split())} FROM {name} LIMIT 0")
        except (OSError, sqlite3.Error) as exc:
            self.close()
            raise ArchiveSchemaError("Cannot read the archive. Check the extracted Race-History.sqlite file.") from exc

    def close(self) -> None:
        if self._conn is not None:
            self._conn.close()
            self._conn = None

    def __enter__(self) -> LocalArchive:
        return self

    def __exit__(self, *_):
        self.close()

    def list_seasons(self) -> tuple[int, ...]:
        return tuple(y for (y,) in self._conn.execute("SELECT year FROM seasons ORDER BY year"))

    def _races(self, where: str = "", params: tuple = ()) -> tuple[RaceSummary, ...]:
        rows = self._conn.execute(
            """SELECT r.raceId,r.year,r.round,r.name,r.date,c.name,
                      v.result_rows,v.raw_laps,v.clean_laps,v.conflicted_keys
               FROM races r LEFT JOIN circuits c USING(circuitId)
               JOIN coverage v USING(raceId) """
            + where
            + " ORDER BY r.year,r.round,r.raceId",
            params,
        )
        return tuple(RaceSummary(*row, self.source) for row in rows)

    def list_races(self, year: int | None = None) -> tuple[RaceSummary, ...]:
        return self._races("WHERE r.year=?", (year,)) if year is not None else self._races()

    def get_race(self, race_id: int) -> RaceSummary:
        races = self._races("WHERE r.raceId=?", (race_id,))
        if not races:
            raise KeyError(f"Race {race_id} is absent from the archive")
        if len(races) != 1:
            raise ArchiveSchemaError("Multiple coverage records for the same race")
        return races[0]

    def classifications(self, race_id: int) -> tuple[Classification, ...]:
        rows = self._conn.execute(
            """SELECT r.resultId,r.driverId,r.number,
                      COALESCE(d.forename || ' ' || d.surname,'Driver ' || r.driverId),
                      r.constructorId,r.position,r.positionText,r.laps,r.time,s.status
               FROM results r LEFT JOIN drivers d USING(driverId) LEFT JOIN status s USING(statusId)
               WHERE r.raceId=? ORDER BY COALESCE(r.positionOrder,9999),r.resultId""",
            (race_id,),
        )
        return tuple(Classification(*row) for row in rows)

    def race_view(self, race_id: int) -> RaceView:
        """Read one event. A lap can be attributed only to a unique result in this race."""
        race = self.get_race(race_id)
        results = self.classifications(race_id)
        if len(results) != race.result_rows or len({r.result_id for r in results}) != len(results):
            raise ArchiveSchemaError("Result count or result identity mismatch")
        counts = Counter(r.driver_id for r in results)
        conflicts = defaultdict(set)
        for driver, n in self._conn.execute(
            "SELECT driverId,lap FROM repeated_lap_keys WHERE raceId=? AND kind='conflict'", (race_id,)
        ):
            conflicts[driver].add(n)
        grouped = defaultdict(list)
        unassigned = 0
        seen = set()
        for driver, n, ms, clock in self._conn.execute(
            "SELECT driverId,lap,milliseconds,time FROM clean_laps WHERE raceId=? ORDER BY driverId,lap",
            (race_id,),
        ):
            if (driver, n) in seen or n in conflicts[driver] or n < 1:
                raise ArchiveSchemaError("Unexpected duplicate, conflict or invalid lap in clean_laps")
            seen.add((driver, n))
            if counts[driver] == 1:
                grouped[driver].append(Lap(driver, n, ms, clock))
            else:
                unassigned += 1
        if len(seen) != race.clean_laps or sum(map(len, conflicts.values())) != race.conflicted_keys:
            raise ArchiveSchemaError("Timing and coverage disagree for this race")
        entries = tuple(
            DriverRaceView(
                race, r, tuple(grouped[r.driver_id]), tuple(sorted(conflicts[r.driver_id])), counts[r.driver_id] > 1
            )
            for r in results
        )
        return RaceView(race, entries, unassigned)

    def driver_race_view(self, race_id: int, driver_id: int) -> DriverRaceView:
        return self.race_view(race_id).driver(driver_id)

    def laps(self, race_id: int, driver_id: int) -> tuple[Lap, ...]:
        return self.driver_race_view(race_id, driver_id).timed_laps

    def compare_laps(self, race_id: int, left_driver_id: int, right_driver_id: int) -> tuple[LapPair, ...]:
        race = self.race_view(race_id)
        return paired_laps(race.driver(left_driver_id), race.driver(right_driver_id))

    def segment_summary(
        self, race_id: int, left_driver_id: int, right_driver_id: int, start_lap: int, end_lap: int
    ) -> LapSegmentSummary:
        race = self.race_view(race_id)
        return summarize(race.driver(left_driver_id), race.driver(right_driver_id), start_lap, end_lap)
