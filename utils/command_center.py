"""Point-in-time timing models. Never expose future laps in historical mode."""
import re
import pandas as pd


def as_of(records, cutoff, field='date'):
    data = pd.DataFrame(records).copy()
    if data.empty or field not in data:
        return data.iloc[:0]
    data[field] = pd.to_datetime(data[field], utc=True, errors='coerce')
    return data.loc[data[field].notna() & (data[field] <= pd.Timestamp(cutoff))].sort_values(field)


def visible_laps(records, cutoff):
    data = as_of(records, cutoff, 'date_start')
    if data.empty:
        return data
    age = (pd.Timestamp(cutoff) - data.date_start).dt.total_seconds()
    if 'lap_duration' not in data:
        data['lap_duration'] = float('nan')
    duration = pd.to_numeric(data.lap_duration, errors='coerce')
    completed = duration.notna() & (duration <= age)
    total = pd.Series(0., index=data.index)
    known = pd.Series(True, index=data.index)
    for sector in range(1, 4):
        name = f'duration_sector_{sector}'
        if name not in data:
            data[name] = float('nan')
        value = pd.to_numeric(data[name], errors='coerce')
        known &= value.notna()
        total += value.fillna(0)
        data.loc[~completed & (~known | (total > age)), name] = float('nan')
    if 'lap_duration' not in data:
        data['lap_duration'] = float('nan')
    duration = pd.to_numeric(data.lap_duration, errors='coerce')
    data.loc[duration.isna() | (duration > age), 'lap_duration'] = float('nan')
    # Mini-sector snapshots lack individual timestamps; don't reconstruct their history.
    return data


def latest(records, cutoff, field='date'):
    data = as_of(records, cutoff, field)
    return data.drop_duplicates('driver_number', keep='last') if 'driver_number' in data else data


def timing_board(bundle, cutoff):
    drivers = pd.DataFrame(bundle.get('drivers', []))
    if drivers.empty or 'driver_number' not in drivers:
        return pd.DataFrame()
    fields = [c for c in ['driver_number', 'name_acronym', 'full_name', 'team_name', 'team_colour'] if c in drivers]
    board = drivers[fields].drop_duplicates('driver_number').copy()
    for endpoint, columns in [('position', ['position', 'date']), ('intervals', ['gap_to_leader', 'interval', 'date'])]:
        rows = latest(bundle.get(endpoint, []), cutoff)
        if not rows.empty:
            subset = ['driver_number'] + [c for c in columns if c in rows]
            board = board.merge(rows[subset].rename(columns={'date':endpoint+'_at'}), on='driver_number', how='left')
    laps = visible_laps(bundle.get('laps', []), cutoff)
    if not laps.empty:
        current = laps.drop_duplicates('driver_number', keep='last')
        keep = ['driver_number', 'lap_number', 'date_start', 'duration_sector_1', 'duration_sector_2', 'duration_sector_3']
        board = board.merge(current[[c for c in keep if c in current]], on='driver_number', how='left')
        finished = laps.loc[laps.lap_duration.notna()].drop_duplicates('driver_number', keep='last')
        board = board.merge(finished[['driver_number','lap_duration','lap_number']].rename(columns={'lap_number':'last_lap_number'}),on='driver_number',how='left')
    stints = pd.DataFrame(bundle.get('stints', []))
    compounds, ages, stint_numbers = [], [], []
    for row in board.to_dict('records'):
        lap = row.get('lap_number')
        eligible = stints.loc[(stints.driver_number == row['driver_number']) & (stints.lap_start <= lap)] if not stints.empty and pd.notna(lap) else pd.DataFrame()
        if eligible.empty:
            compounds.append(None); ages.append(None); stint_numbers.append(None)
            continue
        stint = eligible.sort_values('stint_number').iloc[-1]
        compounds.append(stint.get('compound'))
        # Estimate completed laps on this set; no claim of physical wear percentage.
        completed = row.get('last_lap_number')
        initial = stint.get('tyre_age_at_start')
        ages.append(max(0, completed-stint.lap_start+1)+initial if pd.notna(completed) and pd.notna(initial) else None)
        stint_numbers.append(stint.stint_number)
    board['compound'], board['estimated_tyre_laps'], board['stint_number'] = compounds, ages, stint_numbers
    pits = as_of(bundle.get('pit', []), cutoff)
    if not pits.empty:
        board = board.merge(pits.groupby('driver_number').size().rename('pit_visits'),on='driver_number',how='left')
    else:
        board['pit_visits'] = float('nan')
    return board.sort_values('position', na_position='last') if 'position' in board else board


def team_color(value):
    value = str(value).lstrip('#')
    return '#'+value if re.fullmatch(r'[0-9a-fA-F]{6}', value) else '#a6b0c4'


def format_seconds(value):
    if pd.isna(value):
        return '—'
    return f'{float(value):.3f}'


def sector_styles(board, laps):
    """Purple: best seen in session; green: personal best; amber: other recorded time."""
    output = pd.DataFrame('', index=board.index, columns=board.columns)
    for sector in range(1,4):
        column=f'duration_sector_{sector}'
        if column not in board or column not in laps or laps.empty:
            continue
        valid=laps.loc[pd.to_numeric(laps[column],errors='coerce') > 0]
        if valid.empty:
            continue
        best=valid[column].min()
        personal=valid.groupby('driver_number')[column].min()
        for index, row in board.iterrows():
            value=row.get(column)
            if pd.isna(value):
                continue
            color='#c27bff' if abs(value-best)<.0005 else '#53d89d' if abs(value-personal.get(row.driver_number,float('inf')))<.0005 else '#f3c869'
            output.loc[index,column]=f'color: {color}; font-weight: 700'
    return output
