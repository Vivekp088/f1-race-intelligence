"""Pure transformations; missing timing is never filled with zero."""
import numpy as np
import pandas as pd


def lap_table(laps):
    data = pd.DataFrame(laps).copy()
    for name in ['LapTime', 'Sector1Time', 'Sector2Time', 'Sector3Time']:
        if name in data:
            data[name + 'Seconds'] = pd.to_timedelta(data[name]).dt.total_seconds()
    return data


def clean_pace(laps):
    data = lap_table(laps)
    if data.empty or 'LapTimeSeconds' not in data:
        return data
    mask = data.LapTimeSeconds.notna()
    for name in ['PitInTime', 'PitOutTime']:
        if name in data:
            mask &= data[name].isna()
    if 'IsAccurate' in data:
        mask &= data.IsAccurate.eq(True)
    if 'TrackStatus' in data:
        mask &= data.TrackStatus.astype(str).eq('1')
    data = data.loc[mask].copy()
    if not data.empty:
        median = data.groupby('Driver').LapTimeSeconds.transform('median')
        data = data.loc[data.LapTimeSeconds.between(median * .85, median * 1.15)]
    return data


def stint_summary(laps):
    data = lap_table(laps)
    if data.empty:
        return pd.DataFrame()
    return data.groupby(['Driver', 'Stint', 'Compound'], dropna=False).agg(
        Start=('LapNumber', 'min'), End=('LapNumber', 'max'), Laps=('LapNumber', 'size'),
        MedianSeconds=('LapTimeSeconds', 'median')).reset_index()


def delta_trace(reference, comparison):
    """Elapsed comparison minus reference on their common distance range."""
    def prepare(df):
        df = df[['Distance', 'Time']].dropna().sort_values('Distance').drop_duplicates('Distance')
        return df.Distance.to_numpy(), pd.to_timedelta(df.Time).dt.total_seconds().to_numpy()
    x, t = prepare(reference)
    y, u = prepare(comparison)
    if len(x) < 2 or len(y) < 2:
        raise ValueError('Not enough telemetry samples for a delta')
    lower, upper = max(x[0], y[0]), min(x[-1], y[-1])
    if lower >= upper:
        raise ValueError('Telemetry distance ranges do not overlap')
    grid = np.linspace(lower, upper, 600)
    return pd.DataFrame({'Distance': grid, 'Delta': np.interp(grid, y, u) - np.interp(grid, x, t)})


def latest_by_driver(records, time_column='date'):
    data = pd.DataFrame(records)
    if data.empty or 'driver_number' not in data:
        return pd.DataFrame(columns=['driver_number'])
    if time_column in data:
        data[time_column] = pd.to_datetime(data[time_column], utc=True, errors='coerce')
        data = data.dropna(subset=[time_column]).sort_values(time_column)
    return data.drop_duplicates('driver_number', keep='last')


def replay_timing(laps, seconds):
    data = lap_table(laps)
    data = data.loc[pd.to_timedelta(data.Time).dt.total_seconds() <= seconds]
    return data.sort_values('Time').groupby('Driver', as_index=False).tail(1)
