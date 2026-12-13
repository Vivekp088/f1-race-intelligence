from pathlib import Path
from fixture_data import synthetic_race
import unittest
from unittest.mock import patch
from streamlit.testing.v1 import AppTest

DATA = synthetic_race()["openf1"]
SESSION = DATA["sessions"][0]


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
        def fake(endpoint, params):
            return DATA.get(endpoint, [])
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
                if page == 'Live Timing':
                    self.assertTrue(app.dataframe[-1].value['intervals_interval'].isna().all())
                if page == 'Race Control & Weather':
                    self.assertEqual(len(app.dataframe[-1].value), 2)
                    self.assertTrue(app.dataframe[-1].value['air_temperature'].isna().any())
                self.assertEqual(len(app.exception),0,page)
                self.assertEqual(len(app.error),0, (page, [e.value for e in app.error]))

if __name__ == '__main__': unittest.main()
