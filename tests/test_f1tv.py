import base64
from pathlib import Path
import time
from types import SimpleNamespace
import unittest
from unittest.mock import patch,Mock
import json
import zlib
from signalrcore.messages.completion_message import CompletionMessage
from streamlit.testing.v1 import AppTest
from services.f1tv_service import F1TVStream,merge_patch,decode_payload,timing_board,positions,sign_in

TOPICS={
 'SessionInfo':{'Key':1,'Name':'Race','Meeting':{'Location':'Melbourne'},'StartDate':'2025-03-16T04:00:00','Path':'2025/race/'},
 'DriverList':{'1':{'Tla':'VER','FullName':'Max Verstappen','TeamName':'Red Bull','TeamColour':'3671C6'}},
 'TimingData':{'Lines':{'1':{'Position':'1','NumberOfLaps':4,'LastLapTime':{'Value':'1:23.456'},'Sectors':[{'Value':'30.1'},{'Value':'25.1'},{'Value':'28.256'}],'GapToLeader':'','IntervalToPositionAhead':{'Value':''}}}},
 'TimingAppData':{'Lines':{'1':{'Stints':{'0':{'Compound':'SOFT','TotalLaps':4}}}}},
 'WeatherData':{'AirTemp':'20','TrackTemp':'30'},
 'TrackStatus':{'Status':'1','Message':'AllClear'}}


def token():return SimpleNamespace(value='test-only-subscription-token',is_valid=lambda:True)


class F1TVTransforms(unittest.TestCase):
    def test_indexed_array_patch_preserves_other_sectors(self):
        result=merge_patch([{'Value':'30'},{'Value':''},{'Value':''}],{'1':{'Value':'25'}})
        self.assertEqual(result,[{'Value':'30'},{'Value':'25'},{'Value':''}])

    def test_compressed_positions_are_decoded(self):
        original={'Position':[{'Timestamp':'2025-03-16T04:00:00Z','Entries':{'1':{'X':1,'Y':2}}}]}
        compressor=zlib.compressobj(wbits=-15)
        encoded=base64.b64encode(compressor.compress(json.dumps(original).encode())+compressor.flush()).decode()
        decoded=decode_payload('Position.z',encoded)
        self.assertEqual(positions({'Position.z':decoded})[0]['x'],1)

    def test_timing_and_tyres_are_provider_values(self):
        row=timing_board(TOPICS).iloc[0]
        self.assertAlmostEqual(row.lap_duration,83.456)
        self.assertEqual(row.compound,'SOFT')
        self.assertEqual(row.estimated_tyre_laps,4)
        self.assertEqual(row.completed_laps,4)

    def test_stream_snapshot_isolated_and_session_resets(self):
        stream=F1TVStream(token())
        stream.ingest(CompletionMessage('1',TOPICS,None))
        snapshot=stream.snapshot()
        snapshot['topics']['DriverList'].clear()
        self.assertTrue(stream.snapshot()['topics']['DriverList'])
        stream.ingest(['SessionInfo',{'Key':2},'2025-03-16T06:00:00Z'])
        self.assertNotIn('TimingData',stream.snapshot()['topics'])
        stream.stop()
        self.assertIsNone(stream._token)

    @patch('services.f1tv_service.F1TimingConnection')
    @patch('services.f1tv_service.requests.Session')
    def test_denied_transport_stops_without_anonymous_retry(self,http,builder):
        http.return_value.__enter__.return_value.options.return_value=Mock(status_code=403)
        stream=F1TVStream(token())
        stream._run()
        request=http.return_value.__enter__.return_value.options
        self.assertEqual(request.call_count,1)
        self.assertEqual(request.call_args.kwargs['headers']['Authorization'],'Bearer test-only-subscription-token')
        builder.assert_not_called()
        self.assertFalse(stream.snapshot()['connected'])

    @patch('services.f1tv_service.F1TimingConnection')
    @patch('services.f1tv_service.requests.Session')
    def test_authenticated_transport_subscribes_to_timing(self,http,builder):
        response=Mock(status_code=200)
        response.cookies.get.return_value=None
        http.return_value.__enter__.return_value.options.return_value=response
        stream=F1TVStream(token())
        connection=builder.return_value
        def start():
            stream._opened()
            stream._stop.set()
        connection.start.side_effect=start
        stream._run()
        connection.send.assert_called_once()
        self.assertEqual(connection.send.call_args.args[0],'Subscribe')
        self.assertIn('TimingData',connection.send.call_args.args[1][0])
        connection.stop.assert_called_once()
        self.assertEqual(builder.call_args.kwargs['headers']['Authorization'],'Bearer test-only-subscription-token')

    @patch('services.f1tv_service.F1TimingConnection')
    @patch('services.f1tv_service.requests.Session')
    def test_options_405_continues_to_authenticated_connection(self,http,connection_type):
        http.return_value.__enter__.return_value.options.return_value=Mock(status_code=405)
        stream=F1TVStream(token())
        connection=connection_type.return_value
        connection.start.side_effect=lambda:stream._stop.set()
        stream._run()
        connection.start.assert_called_once()
        self.assertEqual(connection_type.call_args.kwargs['headers'],{'Authorization':'Bearer test-only-subscription-token'})
        self.assertEqual(stream.snapshot()['diagnostics'],{})
        self.assertEqual(http.return_value.__enter__.return_value.options.call_count,1)

    @patch('fastf1.internals.f1account.login.login')
    def test_signin_uses_f1_client_without_token_storage(self,login):
        login.return_value=token()
        self.assertIs(sign_in(' user@example.com ','password'),login.return_value)
        login.assert_called_once_with('user@example.com','password')

    @patch('fastf1.internals.f1account.login.login',side_effect=RuntimeError('secret error token'))
    def test_signin_errors_are_sanitized(self,login):
        with self.assertRaises(ValueError) as error:sign_in('u','p')
        self.assertNotIn('secret',str(error.exception))


class F1TVPage(unittest.TestCase):
    def test_login_form_and_personal_live_view(self):
        stream=F1TVStream(token())
        stream.ingest(CompletionMessage('1',TOPICS,None))
        with patch('components.f1tv_connection.sign_in',return_value=token()):
            app=AppTest.from_file(str(Path(__file__).resolve().parents[1]/'app.py'),default_timeout=20).run()
            app.sidebar.selectbox[0].set_value('Advanced tools').run()
            app.sidebar.radio[0].set_value('My F1 TV Pit Wall').run()
            fields = {w.label: w.proto.type for w in app.text_input}
            self.assertEqual(fields['F1 account email'], 1)
            self.assertEqual(fields['F1 account password'], 1)
            links = {link.proto.label: link.proto.url for link in app.get('link_button')}
            self.assertTrue(links['Create an F1 account'].startswith('https://account.formula1.com/'))
            self.assertEqual(links['Open official F1 TV'], 'https://f1tv.formula1.com/')
            next(w for w in app.text_input if w.label=='F1 account email').set_value('u@example.com')
            next(w for w in app.text_input if w.label=='F1 account password').set_value('password')
            next(b for b in app.button if b.label=='Sign in to F1 timing').click().run()
            app.session_state['_f1tv_stream']=stream
            app.run()
            self.assertEqual(len(app.exception),0,[e.message for e in app.exception])
            self.assertEqual(len(app.error),0,[e.value for e in app.error])
            self.assertTrue(any(w.label=='My driver' for w in app.selectbox))
            next(w for w in app.radio if w.label=='Dashboard layout').set_value('Move & resize widgets').run()
            self.assertEqual(len(app.exception),0,[e.message for e in app.exception])
            self.assertTrue(any(m.label=='Fastest lap' for m in app.metric))
            next(w for w in app.toggle if w.label=='Focus mode').set_value(True).run()
            self.assertEqual(len(app.exception),0,[e.message for e in app.exception])
            next(w for w in app.toggle if w.label=='Focus mode').set_value(False).run()
            next(b for b in app.button if b.label=='Sign out of F1 TV connection').click().run()
            self.assertIsNone(stream._token)
            self.assertNotIn('_f1tv_token', app.session_state)
            self.assertNotIn('_f1tv_stream', app.session_state)
            for field in app.text_input:
                if field.label in ('F1 account email', 'F1 account password'):
                    self.assertFalse(field.value)
            self.assertEqual(len(app.exception),0)

if __name__=='__main__':unittest.main()
