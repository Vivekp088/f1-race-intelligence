import pandas as pd
from f1core.analytics import clean_lap_pace, latest_per_driver, timing_rows, tyres_by_stint


def test_latest_per_driver_uses_timestamp_not_list_order():
    rows = [
        {"driver_number": 1, "date": "2025-02-01T14:01:00", "position": 2},
        {"driver_number": 1, "date": "2025-02-01T14:00:00", "position": 3},
        {"driver_number": 4, "date": "2025-02-01T14:00:30", "position": 1},
    ]
    data = latest_per_driver(rows)
    assert data["1"]["position"] == 2
    assert data["4"]["position"] == 1


def test_timing_table_keeps_unavailable_fields_blank():
    rows = timing_rows([{"driver_number": 4, "name_acronym": "NOR"}], [], [], [], [])
    assert rows.iloc[0]["Driver"] == "NOR"
    assert pd.isna(rows.iloc[0]["Pos"])


def test_clean_laps_exclude_pits_and_missing_values():
    laps = pd.DataFrame([
        {"Driver": "VER", "LapNumber": 1, "LapTime": pd.Timedelta(seconds=92),
         "PitInTime": pd.NaT, "PitOutTime": pd.NaT, "Compound": "MEDIUM", "Team": "Red Bull Racing"},
        {"Driver": "VER", "LapNumber": 2, "LapTime": pd.Timedelta(seconds=95),
         "PitInTime": pd.Timedelta(seconds=100), "PitOutTime": pd.NaT,
         "Compound": "MEDIUM", "Team": "Red Bull Racing"},
    ])
    clean = clean_lap_pace(laps)
    assert len(clean) == 1
    assert clean.iloc[0]["LapSeconds"] == 92


def test_stints_grouped_by_driver_number_and_compound():
    laps = pd.DataFrame([
        {"Driver": "VER", "LapNumber": 1, "Stint": 1, "Compound": "MEDIUM"},
        {"Driver": "VER", "LapNumber": 2, "Stint": 1, "Compound": "MEDIUM"},
        {"Driver": "VER", "LapNumber": 3, "Stint": 2, "Compound": "HARD"},
    ])
    stints = tyres_by_stint(laps)
    assert stints["Laps"].tolist() == [2, 1]
    assert stints["Compound"].tolist() == ["MEDIUM", "HARD"]
