"""Pure data transformations reused by historical and live dashboards."""
from __future__ import annotations
import pandas as pd


def latest_per_driver(records: list[dict]) -> dict[str, dict]:
    """Keep the most recent timestamped row for each driver, never invent missing values."""
    output: dict[str, dict] = {}
    for record in sorted(records, key=lambda x: str(x.get("date") or "")):
        number = record.get("driver_number")
        if number is not None:
            output[str(number)] = record
    return output


def timing_rows(
    drivers: list[dict],
    positions: list[dict],
    intervals: list[dict],
    laps: list[dict],
    stints: list[dict],
) -> pd.DataFrame:
    """Latest available race timing snapshot; stale/unknown values remain empty."""
    p = latest_per_driver(positions)
    g = latest_per_driver(intervals)
    l = latest_per_driver(laps)
    t = latest_per_driver(stints)
    result: list[dict] = []
    for driver in drivers:
        number = str(driver.get("driver_number"))
        position = p.get(number, {})
        gap = g.get(number, {})
        lap = l.get(number, {})
        stint = t.get(number, {})
        result.append({
            "Pos": position.get("position"),
            "Driver": driver.get("name_acronym") or driver.get("broadcast_name") or number,
            "Team": driver.get("team_name") or "—",
            "No.": number,
            "Gap to leader": gap.get("gap_to_leader"),
            "Interval": gap.get("interval"),
            "Lap": lap.get("lap_number"),
            "Last lap (s)": lap.get("lap_duration"),
            "Compound": stint.get("compound"),
            "Tyre age": stint.get("tyre_age_at_start"),
        })
    table = pd.DataFrame(result)
    if not table.empty:
        table["_sort"] = pd.to_numeric(table["Pos"], errors="coerce")
        table = table.sort_values(["_sort", "Driver"], na_position="last").drop(columns="_sort")
    return table


def clean_lap_pace(laps: pd.DataFrame) -> pd.DataFrame:
    """Return valid timed laps in seconds, excluding in/out/pit laps and nulls."""
    if laps is None or laps.empty:
        return pd.DataFrame(columns=["Driver", "LapNumber", "LapSeconds", "Compound", "Team"])
    needed = {"Driver", "LapTime", "LapNumber"}
    if not needed.issubset(laps.columns):
        return pd.DataFrame(columns=["Driver", "LapNumber", "LapSeconds", "Compound", "Team"])
    data = laps.copy()
    if "PitInTime" in data:
        data = data.loc[data["PitInTime"].isna()]
    if "PitOutTime" in data:
        data = data.loc[data["PitOutTime"].isna()]
    data["LapSeconds"] = pd.to_timedelta(data["LapTime"]).dt.total_seconds()
    data = data.loc[data["LapSeconds"].between(45, 300)].copy()
    for column in ["Compound", "Team"]:
        if column not in data:
            data[column] = None
    return data[["Driver", "LapNumber", "LapSeconds", "Compound", "Team"]]


def tyres_by_stint(laps: pd.DataFrame) -> pd.DataFrame:
    """Lap ranges for each driver/stint. Continuous stints, not inferred pit time."""
    if laps is None or laps.empty or not {"Driver", "LapNumber", "Stint", "Compound"}.issubset(laps):
        return pd.DataFrame(columns=["Driver", "Stint", "Compound", "Start", "End", "Laps"])
    frame = laps.dropna(subset=["Driver", "LapNumber", "Stint"]).copy()
    result = (
        frame.groupby(["Driver", "Stint", "Compound"], dropna=False)
        .agg(Start=("LapNumber", "min"), End=("LapNumber", "max"))
        .reset_index()
    )
    result["Laps"] = result["End"] - result["Start"] + 1
    return result.sort_values(["Driver", "Start"])
