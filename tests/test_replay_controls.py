import unittest
from unittest.mock import patch
import pandas as pd
from streamlit.testing.v1 import AppTest

SCRIPT = '''
from types import SimpleNamespace
import pandas as pd
from views.race_replay import render
laps = pd.DataFrame({'Driver':['VER'], 'Time':pd.to_timedelta([2],unit='s'), 'LapNumber':[1], 'Position':[1], 'LapTime':pd.to_timedelta([2],unit='s'), 'Compound':['HARD']})
status = pd.DataFrame({'Time':pd.to_timedelta([0],unit='s'),'Status':['1'],'Message':['AllClear']})
render(SimpleNamespace(laps=laps, track_status=status),(2025,1,'R'))
'''


class ReplayControls(unittest.TestCase):
    def test_prepare_seek_play_pause_reset(self):
        coords=pd.DataFrame({'frame':[0,1,2], 'X':[0,1,2], 'Y':[0,1,0], 'Driver':['VER']*3, 'Color':['#123456']*3})
        with patch('views.race_replay.get_replay_frames',return_value=(coords,coords[['X','Y']])):
            app=AppTest.from_string(SCRIPT).run()
            next(b for b in app.button if b.label=='Prepare replay').click().run()
            app.selectbox[0].set_value(1).run()
            app.slider[0].set_value(1).run()
            next(b for b in app.button if b.label=='Play').click().run()
            next(b for b in app.button if b.label=='Pause').click().run()
            next(b for b in app.button if b.label=='Reset').click().run()
            self.assertEqual(app.slider[0].value,0)
            self.assertEqual(len(app.exception),0)
            self.assertEqual(len(app.error),0)

if __name__ == '__main__': unittest.main()
