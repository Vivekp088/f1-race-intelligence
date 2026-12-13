from pathlib import Path
import os
import unittest
from unittest.mock import patch
import pandas as pd
from streamlit.testing.v1 import AppTest
from utils.command_center import visible_laps, timing_board, sector_styles
from services.command_center_service import load_bundle, map_window
from services.http import ProviderRequestError
from services.openf1_auth import SessionAccess

START='2025-03-16T04:00:00Z'
SESSION={'session_key':9693,'location':'Melbourne','session_name':'Race','date_start':START,'date_end':'2025-03-16T06:00:00Z'}
DRIVERS=[{'driver_number':1,'name_acronym':'VER','full_name':'Max Verstappen','team_name':'Red Bull','team_colour':'3671C6'}]
LAPS=[{'driver_number':1,'lap_number':1,'date_start':START,'lap_duration':90.,'duration_sector_1':30.,'duration_sector_2':30.,'duration_sector_3':30.}, {'driver_number':1,'lap_number':2,'date_start':'2025-03-16T04:01:30Z','lap_duration':88.,'duration_sector_1':28.,'duration_sector_2':30.,'duration_sector_3':30.}]
BUNDLE={'drivers':DRIVERS,'laps':LAPS,'position':[{'driver_number':1,'date':START,'position':1}], 'stints':[{'driver_number':1,'stint_number':1,'lap_start':1,'tyre_age_at_start':3,'compound':'SOFT'}, {'driver_number':1,'stint_number':2,'lap_start':10,'tyre_age_at_start':0,'compound':'HARD'}], 'weather':[{'date':START,'air_temperature':20,'track_temperature':30,'rainfall':0}], 'race_control':[{'date':START,'message':'GREEN LIGHT','category':'Flag','flag':'GREEN'}], 'team_radio':[{'date':'2025-03-16T04:00:30Z','driver_number':1,'recording_url':'https://example.com/radio.mp3'}]}


class TimingModelTests(unittest.TestCase):
    def test_future_sector_and_lap_not_revealed(self):
        data=visible_laps(LAPS,pd.Timestamp(START)+pd.Timedelta(seconds=45))
        self.assertEqual(len(data),1)
        self.assertEqual(data.iloc[0].duration_sector_1,30)
        self.assertTrue(pd.isna(data.iloc[0].duration_sector_2))
        self.assertTrue(pd.isna(data.iloc[0].lap_duration))

    def test_completed_lap_preserves_known_sectors_with_missing_first(self):
        rows=[{**LAPS[0],'duration_sector_1':None}]
        data=visible_laps(rows,pd.Timestamp(START)+pd.Timedelta(seconds=100))
        self.assertTrue(pd.isna(data.iloc[0].duration_sector_1))
        self.assertEqual(data.iloc[0].duration_sector_2,30.)

    def test_timing_html_escapes_provider_text(self):
        from components.timing_tower import tower_html
        board=timing_board(BUNDLE,pd.Timestamp(START)+pd.Timedelta(seconds=100))
        board.loc[:,'name_acronym']='<script>alert(1)</script>'
        markup=tower_html(board,visible_laps(LAPS,pd.Timestamp(START)+pd.Timedelta(seconds=100)))
        self.assertNotIn('<script>',markup)
        self.assertIn('&lt;script&gt;',markup)

    def test_future_stint_not_revealed_and_tyre_age_estimated(self):
        board=timing_board(BUNDLE,pd.Timestamp(START)+pd.Timedelta(seconds=100))
        self.assertEqual(board.iloc[0].compound,'SOFT')
        self.assertEqual(board.iloc[0].estimated_tyre_laps,4)
        self.assertEqual(board.iloc[0].lap_duration,90)
        self.assertTrue(pd.isna(board.iloc[0].duration_sector_1))

    def test_sector_best_colors(self):
        cutoff=pd.Timestamp(START)+pd.Timedelta(seconds=200)
        board=timing_board(BUNDLE,cutoff)
        colors=sector_styles(board,visible_laps(LAPS,cutoff))
        self.assertIn('#c27bff',colors.iloc[0].duration_sector_1)

    @patch('services.command_center_service.historical')
    def test_location_window_is_bounded(self,request):
        request.return_value=[]
        point=pd.Timestamp(START)
        map_window(9693,point)
        endpoint,params=request.call_args.args
        self.assertEqual(endpoint,'location')
        values=dict(params)
        self.assertEqual(pd.Timestamp(values['date<'])-pd.Timestamp(values['date>']),pd.Timedelta(seconds=12))

    @patch('services.command_center_service.polling')
    @patch('services.command_center_service.historical',return_value=DRIVERS)
    def test_live_lap_updates_merge_with_list_channels(self,history,poll):
        def response(endpoint,params):
            if endpoint=='laps':
                return [{**LAPS[0],'duration_sector_2':29.,'segments_sector_1':[2049]}],START
            return [],START
        poll.side_effect=response
        previous={'drivers':DRIVERS,'laps':[{**LAPS[0],'segments_sector_1':[2048]}]}
        result=load_bundle(9693,True,previous)
        self.assertNotIn('laps',result['errors'])
        self.assertEqual(len(result['laps']),1)
        self.assertEqual(result['laps'][0]['duration_sector_2'],29.)

    @patch('services.command_center_service.historical',side_effect=ProviderRequestError(429))
    def test_rate_limit_stops_remaining_requests(self,request):
        result=load_bundle(9693)
        self.assertEqual(request.call_count,1)
        self.assertEqual(len(result['errors']),9)


class CommandCenterViews(unittest.TestCase):
    def test_historical_cockpit_and_driver_radio(self):
        with patch('views.command_center.load_bundle',return_value=BUNDLE), patch('views.command_center.map_window',return_value=[]):
            app=AppTest.from_file(str(Path(__file__).resolve().parents[1]/'app.py'),default_timeout=20)
            app.session_state['open_sessions']=(2025,[SESSION])
            app.run()
            self.assertEqual(len(app.exception),0,[e.message for e in app.exception])
            self.assertEqual(len(app.error),0,[e.value for e in app.error])
            self.assertEqual(len(app.get('audio')),1)
            app.slider[0].set_value(15).run()
            self.assertEqual(len(app.get('audio')),0)
            self.assertEqual(len(app.exception),0)

    def test_turn_focus_updates_circuit_panel(self):
        track=pd.DataFrame({'X':[0,100,0],'Y':[0,100,0]})
        corners=pd.DataFrame({'Number':[1,2],'Letter':['',''],'X':[0,100],'Y':[0,100],'Distance':[100.,200.]})
        with patch('views.command_center.load_bundle',return_value=BUNDLE),patch('views.command_center.map_window',return_value=[]):
            app=AppTest.from_file(str(Path(__file__).resolve().parents[1]/'app.py'),default_timeout=20)
            app.session_state['open_sessions']=(2025,[SESSION])
            app.session_state['command_geometry_9693']=(track,corners)
            app.run()
            next(w for w in app.selectbox if w.label=='Turn focus').set_value('T2').run()
            self.assertEqual(len(app.exception),0)
            self.assertTrue(any('T2' in c.value and '200 m' in c.value for c in app.caption))

    def test_one_click_historical_session(self):
        with patch('views.command_center.historical',return_value=[SESSION]),patch('views.command_center.load_bundle',return_value=BUNDLE),patch('views.command_center.map_window',return_value=[]):
            app=AppTest.from_file(str(Path(__file__).resolve().parents[1]/'app.py'),default_timeout=20).run()
            next(b for b in app.button if b.label=='Explore 2025 Australian Grand Prix').click().run()
            self.assertEqual(app.session_state['open_sessions'][1][0]['session_key'],9693)
            self.assertEqual(len(app.exception),0)
            self.assertEqual(len(app.error),0)

    def test_configured_live_session_uses_live_loader(self):
        now=pd.Timestamp.now(tz='UTC')
        session={**SESSION,'date_start':(now-pd.Timedelta(minutes=30)).isoformat(),'date_end':(now+pd.Timedelta(minutes=30)).isoformat()}
        with patch('views.command_center.load_bundle',return_value=BUNDLE) as loader,patch('views.command_center.map_window',return_value=[]):
            app=AppTest.from_file(str(Path(__file__).resolve().parents[1]/'app.py'),default_timeout=20)
            app.session_state['_openf1_access'] = SessionAccess('test-only-token')
            app.session_state['open_sessions']=(2025,[session])
            app.run()
            next(r for r in app.radio if r.label=='Data mode').set_value('Live OpenF1').run()
            self.assertTrue(loader.called)
            self.assertTrue(loader.call_args.args[1])
            self.assertEqual(len(app.exception),0)
            self.assertEqual(len(app.error),0,[e.value for e in app.error])

    def test_live_mode_without_token_makes_no_feed_requests(self):
        with patch.dict(os.environ,{'OPENF1_ACCESS_TOKEN':''}),patch('views.command_center.load_bundle') as loader:
            app=AppTest.from_file(str(Path(__file__).resolve().parents[1]/'app.py'),default_timeout=20)
            app.session_state['open_sessions']=(2025,[SESSION])
            app.session_state['command_bundle_9693_False']=BUNDLE
            app.run()
            next(r for r in app.radio if r.label=='Data mode').set_value('Live OpenF1').run()
            loader.assert_not_called()
            self.assertEqual(len(app.exception),0)

if __name__=='__main__': unittest.main()
