from pathlib import Path
import unittest
from unittest.mock import patch
from streamlit.testing.v1 import AppTest

SESSION = {'session_key': 9693, 'session_name':'Race', 'date_start':'2025-03-16T04:00:00+00:00', 'date_end':'2025-03-16T06:00:00+00:00', 'location':'Melbourne'}
DATA = {
 'drivers':[{'driver_number':1,'name_acronym':'VER','full_name':'Max Verstappen'}],
 'position':[{'driver_number':1,'date':'2025-03-16T05:00:00Z','position':2}],
 'laps':[{'driver_number':1,'date_start':'2025-03-16T05:00:00Z','lap_number':12,'lap_duration':90.,'duration_sector_1':30.}],
 'intervals':[{'driver_number':1,'date':'2025-03-16T05:00:00Z','gap_to_leader':2.,'interval':2.}],
 'stints':[{'driver_number':1,'stint_number':1,'compound':'HARD','lap_start':1,'lap_end':12}],
 'pit':[],
 'race_control':[{'date':'2025-03-16T05:00:00Z','category':'Flag','flag':'YELLOW','message':'YELLOW FLAG'}],
 'weather':[{'date':'2025-03-16T05:00:00Z','air_temperature':20.,'track_temperature':30.}],
 'team_radio':[{'date':'2025-03-16T05:00:00Z','recording_url':'https://example.com/clip.mp3'}]
}


class OpenF1Views(unittest.TestCase):
    def test_partial_timing_without_position_or_stint_number(self):
        feeds = {'sessions': [{}, SESSION], 'stints': [{'driver_number': 1, 'compound': 'HARD'}]}
        with patch('views.openf1_pages.historical', side_effect=lambda endpoint, params: feeds.get(endpoint, [])):
            app = AppTest.from_file(str(Path(__file__).resolve().parents[1] / 'app.py')).run()
            app.sidebar.selectbox[0].set_value('Watch & follow').run()
            app.sidebar.radio[0].set_value('Live Timing').run()
            next(b for b in app.button if b.label == 'Find OpenF1 sessions').click().run()
            self.assertFalse(app.exception)
            self.assertFalse(app.error)
            self.assertIn('HARD', app.dataframe[-1].value['stints_compound'].tolist())


    def test_historical_pages_with_provider_records(self):
        def fake(endpoint, params): return [SESSION] if endpoint == 'sessions' else DATA.get(endpoint, [])
        with patch('views.openf1_pages.historical', side_effect=fake):
            app=AppTest.from_file(str(Path(__file__).resolve().parents[1]/'app.py')).run()
            app.sidebar.selectbox[0].set_value('Watch & follow').run()
            app.sidebar.radio[0].set_value('Live Timing').run()
            next(b for b in app.button if b.label == 'Find OpenF1 sessions').click().run()
            for page in ['Live Timing','Race Control & Weather','Team Radio']:
                app.sidebar.radio[0].set_value(page).run()
                if page=='Team Radio':
                    next(b for b in app.button if b.label=='Find recordings').click().run()
                    self.assertEqual(len(app.get('audio')),1)
                self.assertEqual(len(app.exception),0,page)
                self.assertEqual(len(app.error),0, (page, [e.value for e in app.error]))

if __name__ == '__main__': unittest.main()
