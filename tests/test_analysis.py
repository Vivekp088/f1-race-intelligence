import unittest
import numpy as np
import pandas as pd
from utils.analysis import clean_pace, delta_trace, latest_by_driver, stint_summary, replay_timing


class TransformTests(unittest.TestCase):
    def setUp(self):
        self.laps = pd.DataFrame({
            'Driver': ['VER']*5, 'LapNumber': [1,2,3,4,5], 'LapTime': pd.to_timedelta([90,91,140,92,None], unit='s'),
            'Time': pd.to_timedelta([90,181,321,413,500], unit='s'),
            'PitInTime': pd.to_timedelta([None,None,None,413,None], unit='s'),
            'PitOutTime': pd.to_timedelta([None]*5), 'TrackStatus': ['1','1','4','1','1'],
            'IsAccurate': [True]*5, 'Stint': [1,1,1,2,2], 'Compound': ['SOFT']*3+['HARD']*2})

    def test_clean_pace_excludes_pits_flags_and_missing(self):
        self.assertEqual(clean_pace(self.laps).LapNumber.tolist(), [1,2])

    def test_stints_count_recorded_laps(self):
        data = stint_summary(self.laps)
        self.assertEqual(data.Laps.tolist(), [3,2])
        self.assertEqual(data.Start.tolist(), [1,4])

    def test_delta_sign_and_common_range(self):
        a = pd.DataFrame({'Distance':[0,100,200], 'Time':pd.to_timedelta([0,10,20],unit='s')})
        b = pd.DataFrame({'Distance':[50,100,150], 'Time':pd.to_timedelta([6,12,18],unit='s')})
        result = delta_trace(a,b)
        self.assertEqual(result.Distance.min(),50)
        self.assertEqual(result.Distance.max(),150)
        self.assertAlmostEqual(result.Delta.iloc[-1],3)

    def test_delta_rejects_empty(self):
        empty = pd.DataFrame(columns=['Distance','Time'])
        with self.assertRaises(ValueError): delta_trace(empty,empty)

    def test_latest_sorts_provider_times(self):
        rows=[{'driver_number':1,'date':'2025-01-01T00:02:00Z','position':2}, {'driver_number':1,'date':'2025-01-01T00:01:00Z','position':1}]
        self.assertEqual(latest_by_driver(rows).iloc[0].position,2)

    def test_replay_has_no_future_laps(self):
        self.assertEqual(replay_timing(self.laps, 180).LapNumber.tolist(), [1])
        self.assertTrue(replay_timing(self.laps, 0).empty)

if __name__ == '__main__': unittest.main()
