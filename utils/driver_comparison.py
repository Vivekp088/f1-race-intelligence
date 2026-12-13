"""Comparable live snapshots without inventing missing telemetry."""
import pandas as pd
from services.f1tv_service import car_telemetry

FIELDS=[('Best lap (s)','best_lap_duration'),('Last completed lap (s)','lap_duration'),('Sector 1 (s)','duration_sector_1'),('Sector 2 (s)','duration_sector_2'),('Sector 3 (s)','duration_sector_3'),('Compound','compound'),('Reported tyre laps','estimated_tyre_laps'),('Speed (km/h)','speed'),('Throttle (%)','throttle'),('Brake (raw)','brake'),('RPM','rpm'),('Gear','gear'),('DRS code','drs_code')]


def enriched_board(board,topics):
    data=board.copy()
    cars={row.driver_number:car_telemetry(topics,row.driver_number) for row in data.itertuples()}
    for name in ['speed','throttle','brake','rpm','gear','drs_code','car_provider_at']:
        data[name]=[cars[row.driver_number].get('provider_at' if name=='car_provider_at' else name) for row in data.itertuples()]
    return data


def compare_table(board,drivers):
    if board.empty or 'driver_number' not in board:return pd.DataFrame()
    chosen=board.loc[board.driver_number.isin(drivers)]
    rows=[]
    for label,column in FIELDS:
        row={'Measurement':label}
        for driver in chosen.to_dict('records'):
            row[f"{driver.get('name_acronym',driver['driver_number'])} #{driver['driver_number']}"]=driver.get(column)
        rows.append(row)
    return pd.DataFrame(rows)
