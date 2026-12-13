"""Unified, read-only OpenF1 model for the public historical-race demo.

A snapshot represents ONE completed Race session. All panels use its session_key
and driver numbers. No account access, secrets, or historical results are invented.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Callable
import re

import pandas as pd

from services.http import get_json


OPENF1_BASE = "https://api.openf1.org/v1"
# Curated completed races. The provider is still authoritative for coverage.
RACE_PRESETS = (
    (2025, "Australia"),
    (2025, "Bahrain"),
    (2025, "Japan"),
    (2024, "Bahrain"),
)
VALID_ENDPOINTS = frozenset({"sessions", "drivers", "laps", "stints", "race_control"})


class HistoricalDataError(ValueError):
    """Safe, actionable error for a missing or unavailable historical dataset."""


@dataclass
class RaceSnapshot:
    session_key: int
    year: int
    grand_prix: str
    date_start: str
    fetched_at: str
    drivers: pd.DataFrame
    laps: pd.DataFrame
    stints: pd.DataFrame
    events: pd.DataFrame
    warnings: tuple[str, ...] = ()

    @property
    def driver_codes(self) -> list[str]:
        return sorted(self.drivers["code"].dropna().unique().tolist())


def _public_fetch(endpoint: str, params: dict) -> list[dict]:
    if endpoint not in VALID_ENDPOINTS:
        raise HistoricalDataError("Unsupported historical data endpoint.")
    try:
        payload = get_json(f"{OPENF1_BASE}/{endpoint}", params=params, headers={})
    except Exception as exc:
        # A provider/library error can include URLs or tokens. Never echo it.
        raise HistoricalDataError(
            "The historical data provider is temporarily unavailable. Try another race or retry later."
        ) from exc
    if not isinstance(payload, list) or any(not isinstance(x, dict) for x in payload):
        raise HistoricalDataError("The provider returned an unexpected data format.")
    return payload


def _number(value, *, minimum: float = 0, maximum: float = 1_000_000) -> float | None:
    try:
        if value is None or isinstance(value, bool):
            return None
        converted = float(value)
        if pd.isna(converted) or converted < minimum or converted > maximum:
            return None
        return converted
    except (TypeError, ValueError, OverflowError):
        return None


def _driver_number(value) -> int | None:
    n = _number(value, minimum=1, maximum=999)
    if n is None or n != int(n):
        return None
    return int(n)


def normalize_drivers(records: list[dict]) -> pd.DataFrame:
    rows = []
    for row in records:
        number = _driver_number(row.get("driver_number"))
        code = str(row.get("name_acronym") or "").strip().upper()
        if number is None or not re.fullmatch(r"[A-Z0-9]{2,5}", code):
            continue
        rows.append({
            "driver_number": number,
            "code": code,
            "name": str(row.get("full_name") or code).strip()[:80],
            "team": str(row.get("team_name") or "Unknown team").strip()[:80],
        })
    result = pd.DataFrame(rows, columns=["driver_number", "code", "name", "team"])
    if result.empty:
        raise HistoricalDataError("The provider did not return usable driver information for this race.")
    return result.drop_duplicates("driver_number", keep="last").sort_values("code").reset_index(drop=True)


def normalize_laps(records: list[dict], drivers: pd.DataFrame) -> pd.DataFrame:
    codes = dict(zip(drivers.driver_number, drivers.code))
    rows = []
    for lap in records:
        driver = _driver_number(lap.get("driver_number"))
        number = _number(lap.get("lap_number"), minimum=1, maximum=200)
        seconds = _number(lap.get("lap_duration"), minimum=30, maximum=1000)
        if driver not in codes or number is None or number != int(number) or seconds is None:
            continue
        rows.append({
            "driver_number": driver,
            "driver": codes[driver],
            "lap": int(number),
            "lap_seconds": seconds,
            "sector_1": _number(lap.get("duration_sector_1"), minimum=0, maximum=300),
            "sector_2": _number(lap.get("duration_sector_2"), minimum=0, maximum=300),
            "sector_3": _number(lap.get("duration_sector_3"), minimum=0, maximum=300),
            "pit_out": bool(lap.get("is_pit_out_lap") is True),
        })
    columns = ["driver_number", "driver", "lap", "lap_seconds", "sector_1", "sector_2", "sector_3", "pit_out"]
    result = pd.DataFrame(rows, columns=columns)
    if result.empty:
        raise HistoricalDataError("This session has no usable lap times. Select another completed race.")
    # Stable identifiers: one lap per driver+lap, discard invalid/duplicate rows.
    return result.drop_duplicates(["driver_number", "lap"], keep="last").sort_values(["driver", "lap"]).reset_index(drop=True)


def normalize_stints(records: list[dict], drivers: pd.DataFrame) -> pd.DataFrame:
    codes = dict(zip(drivers.driver_number, drivers.code))
    rows = []
    for record in records:
        driver = _driver_number(record.get("driver_number"))
        start = _number(record.get("lap_start"), minimum=1, maximum=200)
        if driver not in codes or start is None or start != int(start):
            continue
        end = _number(record.get("lap_end"), minimum=1, maximum=200)
        compound = str(record.get("compound") or "UNKNOWN").strip().upper()
        rows.append({
            "driver": codes[driver],
            "start": int(start),
            "end": int(end) if end is not None and end >= start else None,
            "compound": compound if re.fullmatch(r"[A-Z_]{2,20}", compound) else "UNKNOWN",
        })
    return pd.DataFrame(rows, columns=["driver", "start", "end", "compound"]).sort_values(
        ["driver", "start"]
    ).reset_index(drop=True)


def normalize_events(records: list[dict]) -> pd.DataFrame:
    rows = []
    for item in records:
        message = str(item.get("message") or "").strip()
        if not message:
            continue
        date = pd.to_datetime(item.get("date"), utc=True, errors="coerce")
        if pd.isna(date):
            continue
        rows.append({
            "time_utc": date,
            "category": str(item.get("category") or "Race control")[:50],
            "message": message[:350],
            "lap": _number(item.get("lap_number"), minimum=1, maximum=200),
        })
    return pd.DataFrame(rows, columns=["time_utc", "category", "message", "lap"]).sort_values(
        "time_utc"
    ).reset_index(drop=True)


def build_snapshot(
    session: dict, drivers: list[dict], laps: list[dict],
    stints: list[dict] | None = None, events: list[dict] | None = None,
    *, warnings: tuple[str, ...] = (),
) -> RaceSnapshot:
    key = _driver_number(session.get("session_key"))
    if key is None:
        # Session keys are larger than driver numbers.
        try:
            key = int(session["session_key"])
            if key <= 0:
                raise ValueError()
        except (TypeError, ValueError, KeyError) as exc:
            raise HistoricalDataError("This session does not have a valid session identifier.") from exc
    start = pd.to_datetime(session.get("date_start"), utc=True, errors="coerce")
    if pd.isna(start):
        raise HistoricalDataError("The provider did not return a valid session date.")
    if start.to_pydatetime() >= datetime.now(timezone.utc):
        raise HistoricalDataError("The requested session has not yet started.")
    result_drivers = normalize_drivers(drivers)
    return RaceSnapshot(
        session_key=key,
        year=int(start.year),
        grand_prix=str(session.get("country_name") or session.get("location") or "Unknown")[:80],
        date_start=start.isoformat(),
        fetched_at=datetime.now(timezone.utc).isoformat(),
        drivers=result_drivers,
        laps=normalize_laps(laps, result_drivers),
        stints=normalize_stints(stints or [], result_drivers),
        events=normalize_events(events or []),
        warnings=warnings,
    )


def load_historical_race(
    year: int, country: str,
    fetcher: Callable[[str, dict], list[dict]] | None = None,
) -> RaceSnapshot:
    """Load a curated, completed Race without private credentials.

    The injectable fetcher makes this testable entirely offline.
    """
    if (year, country) not in RACE_PRESETS:
        raise HistoricalDataError("Select a race from the published demo list.")
    fetcher = fetcher or _public_fetch
    sessions = fetcher("sessions", {"year": year, "country_name": country, "session_name": "Race"})
    eligible = [
        row for row in sessions if row.get("session_name") == "Race"
        and row.get("session_key") is not None
        and pd.notna(pd.to_datetime(row.get("date_end"), utc=True, errors="coerce"))
        and pd.to_datetime(row.get("date_end"), utc=True) < pd.Timestamp.now(tz="UTC")
    ]
    if not eligible:
        raise HistoricalDataError("No completed race was found for this selection.")
    session = sorted(eligible, key=lambda x: str(x.get("date_start") or ""))[-1]
    key = int(session["session_key"])
    drivers = fetcher("drivers", {"session_key": key})
    laps = fetcher("laps", {"session_key": key})
    warnings: list[str] = []
    try:
        stints = fetcher("stints", {"session_key": key})
    except Exception:
        stints = []
        warnings.append("Tyre stint data is unavailable for this session.")
    try:
        events = fetcher("race_control", {"session_key": key})
    except Exception:
        events = []
        warnings.append("Race-control messages are unavailable for this session.")
    return build_snapshot(session, drivers, laps, stints, events, warnings=tuple(warnings))


def driver_summary(snapshot: RaceSnapshot, codes: list[str] | None = None) -> pd.DataFrame:
    valid = snapshot.laps
    if codes:
        valid = valid.loc[valid.driver.isin(codes)]
    valid = valid.loc[~valid.pit_out].copy()
    if valid.empty:
        return pd.DataFrame(columns=["Driver", "Laps", "Fastest (s)", "Median (s)"])
    result = valid.groupby("driver", as_index=False).agg(
        count=("lap", "size"), fastest=("lap_seconds", "min"), median=("lap_seconds", "median")
    )
    result = result.rename(columns={
        "driver": "Driver", "count": "Laps", "fastest": "Fastest (s)", "median": "Median (s)"
    })
    return result.sort_values("Fastest (s)").reset_index(drop=True)


def lap_comparison(snapshot: RaceSnapshot, first: str, second: str) -> pd.DataFrame:
    """Signed per-lap pace difference (second minus first), not a track-position gap."""
    if first == second:
        raise HistoricalDataError("Select two different drivers.")
    if first not in snapshot.driver_codes or second not in snapshot.driver_codes:
        raise HistoricalDataError("Select drivers available in the loaded session.")
    a = snapshot.laps.loc[(snapshot.laps.driver == first) & ~snapshot.laps.pit_out,
                          ["lap", "lap_seconds"]].rename(columns={"lap_seconds": "first_s"})
    b = snapshot.laps.loc[(snapshot.laps.driver == second) & ~snapshot.laps.pit_out,
                          ["lap", "lap_seconds"]].rename(columns={"lap_seconds": "second_s"})
    joined = a.merge(b, on="lap", how="inner").sort_values("lap").reset_index(drop=True)
    joined["delta_s"] = joined["second_s"] - joined["first_s"]
    return joined
