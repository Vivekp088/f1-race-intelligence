"""Explainable historical race analytics. All estimates are explicitly labelled.

These functions are pure pandas transformations of the public OpenF1 snapshot.
No inferred pit-stop duration, sector speed, or weather correction is presented
as measured data.
"""
from __future__ import annotations

import pandas as pd


FLAG_TERMS = ("YELLOW", "RED FLAG", "SAFETY CAR", "VIRTUAL SAFETY CAR", "VSC", "SC DEPLOYED")


def clean_lap_table(snapshot, codes=None, *, exclude_flagged=True):
    """Return annotated laps; clean means no pit-out, flagged lap or long-lap outlier.

    Outlier: >115% of each driver's median recorded lap. This heuristic does not
    reliably remove traffic, pit-in laps, or all neutralization effects.
    """
    laps = snapshot.laps.copy()
    if codes:
        laps = laps[laps["driver"].isin(codes)].copy()
    if laps.empty:
        return laps.assign(analysis_clean=pd.Series(dtype=bool), exclude_reason=pd.Series(dtype=str))
    medians = laps.groupby("driver")["lap_seconds"].transform("median")
    reasons = pd.Series("", index=laps.index, dtype="object")
    reasons.loc[laps["pit_out"].fillna(False)] = "Pit-out lap"
    long_lap = laps["lap_seconds"] > medians * 1.15
    reasons.loc[long_lap & reasons.eq("")] = "Long lap (>115% of driver median)"
    if exclude_flagged and not snapshot.events.empty:
        events = snapshot.events.copy()
        flagged = events["message"].fillna("").str.upper().str.contains(
            "|".join(FLAG_TERMS), regex=True
        ) | events["category"].fillna("").str.upper().str.contains(
            "SAFETY|RED FLAG", regex=True
        )
        # Only exclude explicitly numbered laps. Events without lap numbers
        # cannot reliably be mapped to lap timing.
        lap_numbers = pd.to_numeric(events.loc[flagged, "lap"], errors="coerce").dropna()
        known = set(lap_numbers.astype(int))
        mask = laps["lap"].isin(known)
        reasons.loc[mask & reasons.eq("")] = "Flag or neutralization event"
    laps["exclude_reason"] = reasons
    laps["analysis_clean"] = reasons.eq("")
    return laps


def pace_summary(snapshot, codes=None):
    """Robust descriptive pace, not a fuel/traffic-corrected performance rating."""
    clean = clean_lap_table(snapshot, codes)
    clean = clean.loc[clean["analysis_clean"]].copy()
    columns = ["Driver", "Clean laps", "Median (s)", "Fastest (s)", "Consistency SD (s)"]
    if clean.empty:
        return pd.DataFrame(columns=columns)
    result = clean.groupby("driver").agg(
        **{
            "Clean laps": ("lap_seconds", "count"),
            "Median (s)": ("lap_seconds", "median"),
            "Fastest (s)": ("lap_seconds", "min"),
            "Consistency SD (s)": ("lap_seconds", "std"),
        }
    ).reset_index().rename(columns={"driver": "Driver"})
    # A single observation has no sample standard deviation.
    return result[columns].sort_values("Median (s)").reset_index(drop=True)


def stint_lap_table(snapshot, codes=None):
    """Join published stint boundaries to recorded laps.

    'Stint lap' is not absolute tyre age; a tyre may have been used previously.
    """
    laps = clean_lap_table(snapshot, codes)
    if laps.empty:
        return pd.DataFrame(columns=["driver", "lap", "lap_seconds", "compound", "stint_lap", "analysis_clean"])
    laps["compound"] = "UNKNOWN"
    laps["stint_lap"] = pd.Series(pd.NA, index=laps.index, dtype="Int64")
    if snapshot.stints.empty:
        return laps
    for row in snapshot.stints.itertuples(index=False):
        end = row.end if pd.notna(row.end) else 200
        mask = (laps["driver"] == row.driver) & laps["lap"].between(row.start, end) & laps["stint_lap"].isna()
        laps.loc[mask, "compound"] = row.compound
        laps.loc[mask, "stint_lap"] = (laps.loc[mask, "lap"] - row.start + 1).astype("Int64")
    return laps


def stint_summary(snapshot, codes=None):
    laps = stint_lap_table(snapshot, codes)
    columns = ["Driver", "Compound", "Stint start", "Stint end", "Clean laps", "Median (s)"]
    if laps.empty or snapshot.stints.empty:
        return pd.DataFrame(columns=columns)
    rows = []
    for stint in snapshot.stints.itertuples(index=False):
        if codes and stint.driver not in codes:
            continue
        end = stint.end if pd.notna(stint.end) else 200
        block = laps.loc[
            (laps.driver == stint.driver) & laps.lap.between(stint.start, end)
            & laps.analysis_clean
        ]
        rows.append({
            "Driver": stint.driver, "Compound": stint.compound,
            "Stint start": stint.start, "Stint end": stint.end,
            "Clean laps": len(block),
            "Median (s)": float(block.lap_seconds.median()) if not block.empty else float("nan"),
        })
    return pd.DataFrame(rows, columns=columns)


def sector_summary(snapshot, codes=None):
    laps = clean_lap_table(snapshot, codes)
    laps = laps.loc[laps.analysis_clean]
    columns = ["Driver", "S1 median (s)", "S2 median (s)", "S3 median (s)"]
    if laps.empty:
        return pd.DataFrame(columns=columns)
    return laps.groupby("driver").agg(
        **{
            "S1 median (s)": ("sector_1", "median"),
            "S2 median (s)": ("sector_2", "median"),
            "S3 median (s)": ("sector_3", "median"),
        }
    ).reset_index().rename(columns={"driver": "Driver"})[columns]


def race_story(snapshot):
    """Only recorded race-control items and *inferred* stint transitions."""
    rows = []
    if not snapshot.events.empty:
        for event in snapshot.events.itertuples(index=False):
            rows.append({
                "Lap": int(event.lap) if pd.notna(event.lap) else None,
                "Time (UTC)": event.time_utc,
                "Type": str(event.category),
                "Event": str(event.message),
                "Source": "OpenF1 race control",
            })
    if not snapshot.stints.empty:
        for stint in snapshot.stints.itertuples(index=False):
            if stint.start > 1:
                rows.append({
                    "Lap": int(stint.start), "Time (UTC)": pd.NaT,
                    "Type": "Stint change",
                    "Event": f"{stint.driver} began a {stint.compound} stint",
                    "Source": "Inferred from published stint start (not a timed pit stop)",
                })
    columns = ["Lap", "Time (UTC)", "Type", "Event", "Source"]
    if not rows:
        return pd.DataFrame(columns=columns)
    result = pd.DataFrame(rows, columns=columns)
    return result.sort_values(["Lap", "Time (UTC)"], na_position="last", kind="stable").reset_index(drop=True)
