import unittest
from types import SimpleNamespace
import pandas as pd
from services.f1tv_service import timing_board,F1TVStream
from components.session_bests import bests
from utils.team_logos import logo_uri

class SessionBestsTests(unittest.TestCase):
    def test_reported_bests_are_separate_from_latest(self):
        board=timing_board({'DriverList':{'1':{'Tla':'VER'}},'TimingData':{'Lines':{'1':{'LastLapTime':{'Value':'1:25.000'},'BestLapTime':{'Value':'1:23.456'},'Sectors':[{'Value':'31.000'}]}}},'TimingStats':{'Lines':{'1':{'BestSectors':[{'Value':'29.100'},{'Value':'25.200'},{'Value':'28.900'}]}}}})
        self.assertAlmostEqual(board.iloc[0].best_lap_duration,83.456)
        self.assertEqual(bests(board)[1],('Fastest S1','29.100s','VER'))
        self.assertEqual(bests(board)[0][1],'1:23.456')
    def test_missing_bests_do_not_use_latest_sector(self):
        board=pd.DataFrame([{'name_acronym':'VER','duration_sector_1':20.0}])
        self.assertTrue(all(value=='—' for _,value,_ in bests(board)))
    def test_logo_fallback(self):
        self.assertEqual(logo_uri('Red Bull Racing'),'')  # Licensed team artwork is not distributed
        self.assertEqual(logo_uri('Unknown team'),'')
    def test_observed_path_resets_with_session(self):
        stream=F1TVStream(SimpleNamespace(value='fixture',is_valid=lambda:True))
        stream.ingest(['SessionInfo',{'Key':1},''])
        for i in range(4):
            stream.ingest(['Position.z',{'Position':[{'Timestamp':f'2026-11-06T12:00:0{i}Z','Entries':{'1':{'X':i+10,'Y':20,'Status':'OnTrack'}}}]},''])
        self.assertEqual(len(stream.snapshot()['observed_track']),4)
        stream.ingest(['SessionInfo',{'Key':2},''])
        self.assertEqual(stream.snapshot()['observed_track'],[])

class BestsRegressionTests(unittest.TestCase):
    def test_sparse_sector_indices_keep_sector_identity(self):
        board=timing_board({'DriverList':{'1':{'Tla':'VER'}},'TimingStats':{'Lines':{'1':{'BestSectors':{'1':{'Value':'25.200'}}}}}})
        self.assertTrue(pd.isna(board.iloc[0].best_sector_1))
        self.assertEqual(board.iloc[0].best_sector_2,25.2)
        self.assertTrue(pd.isna(board.iloc[0].best_sector_3))

    def test_blank_best_lap_uses_stats_fallback(self):
        board=timing_board({'DriverList':{'1':{'Tla':'VER'}},'TimingData':{'Lines':{'1':{'BestLapTime':{'Value':''}}}},'TimingStats':{'Lines':{'1':{'PersonalBestLapTime':{'Value':'1:20.100'}}}}})
        self.assertAlmostEqual(board.iloc[0].best_lap_duration,80.1)

    def test_invalid_timing_values_are_not_records(self):
        from services.f1tv_service import seconds
        for value in ['inf','-1','NaN','bad']:
            self.assertTrue(pd.isna(seconds(value)))

    def test_empty_comparison_during_session_transition(self):
        from utils.driver_comparison import compare_table
        self.assertTrue(compare_table(pd.DataFrame(),[1,2]).empty)
