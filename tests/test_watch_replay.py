from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import pandas as pd
from streamlit.testing.v1 import AppTest
from services.archive_service import past_races,session_clock


class ArchiveTests(unittest.TestCase):
    def test_today_future_testing_and_missing_dates_are_excluded(self):
        schedule=pd.DataFrame({'RoundNumber':[1,2,3,0,4],'EventName':['Past','Today','Future','Test','Missing'],'EventDate':['2025-03-16','2026-11-06','2026-11-08','2025-02-01',None]})
        result=past_races(schedule,pd.Timestamp('2026-11-06T14:00:00Z'))
        self.assertEqual([r['name'] for r in result],['Past'])

    def test_manual_alignment(self):
        self.assertEqual(session_clock(180,60,300),420)

    def test_previous_race_can_be_loaded_and_viewed(self):
        race={'round':1,'name':'Australian Grand Prix','date':'2025-03-16'}
        session=SimpleNamespace(session_start_time=pd.Timedelta(seconds=300),results=pd.DataFrame({'Position':[1],'Abbreviation':['NOR'],'TeamName':['McLaren'],'Points':[25],'Status':['Finished']}))
        with patch('views.watch_replay.race_catalogue',return_value=[race]),patch('views.watch_replay.load_fastf1',return_value=session),patch('views.watch_replay.race_replay.render') as replay:
            app=AppTest.from_file(str(Path(__file__).resolve().parents[1]/'app.py'),default_timeout=20).run()
            app.sidebar.selectbox[0].set_value('Watch & follow').run()
            app.sidebar.radio[0].set_value('Watch & Replay').run()
            next(s for s in app.selectbox if s.label == 'Archive season').set_value(2025).run()
            next(b for b in app.button if b.label=='Find previous races').click().run()
            next(b for b in app.button if b.label=='Load this race’s data').click().run()
            replay.assert_called()
            next(b for b in app.button if b.label=='Align tracker to video timestamp').click().run()
            self.assertEqual(app.session_state['replay_target_2025_1_R'],300)
            next(r for r in app.radio if r.label=='Explore race').set_value('Classification').run()
            self.assertEqual(len(app.exception),0,[e.message for e in app.exception])
            self.assertEqual(len(app.error),0)
            self.assertTrue(any('Open F1 TV player'==b.label for b in app.get('link_button')))

if __name__=='__main__':unittest.main()
