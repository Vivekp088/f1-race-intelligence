import unittest
from fixture_data import synthetic_race
from unittest.mock import patch
import pandas as pd
from streamlit.testing.v1 import AppTest

SCRIPT = '''
from types import SimpleNamespace
import pandas as pd
from views.race_replay import render
from fixture_data import synthetic_race
race = synthetic_race()['fastf1']
laps = pd.DataFrame(race['laps'])
for column in ('Time', 'LapTime'):
    laps[column] = pd.to_timedelta(laps[column], unit='s')
status = pd.DataFrame(race['track_status'])
status['Time'] = pd.to_timedelta(status['Time'], unit='s')
render(SimpleNamespace(laps=laps, track_status=status),(2025,1,'R'))
'''


class ReplayControls(unittest.TestCase):
    def test_prepare_seek_play_pause_reset(self):
        coords = pd.DataFrame(synthetic_race()['fastf1']['frames'])
        with patch('views.race_replay.get_replay_frames',return_value=(coords,coords[['X','Y']])):
            app=AppTest.from_string(SCRIPT).run()
            next(b for b in app.button if b.label=='Prepare replay').click().run()
            app.selectbox[0].set_value(1).run()
            app.slider[0].set_value(2).run()
            next(b for b in app.button if b.label=='Play').click().run()
            self.assertEqual(app.slider[0].value, 0)
            next(b for b in app.button if b.label=='Pause').click().run()
            app.slider[0].set_value(1).run()
            next(b for b in app.button if b.label=='Play').click().run()
            next(b for b in app.button if b.label=='Pause').click().run()
            next(b for b in app.button if b.label=='Reset').click().run()
            self.assertEqual(app.slider[0].value,0)
            self.assertEqual(len(app.exception),0)
            self.assertEqual(len(app.error),0)

if __name__ == '__main__': unittest.main()
