from pathlib import Path
import time
import unittest
from unittest.mock import patch,Mock
import requests
from streamlit.testing.v1 import AppTest
from services.openf1_auth import exchange_credentials,AuthenticationError,SessionAccess
from services import openf1_service


class AuthServiceTests(unittest.TestCase):
    @patch('services.openf1_auth.requests.post')
    def test_exchange_uses_documented_form_and_expiry(self,post):
        post.return_value=Mock(status_code=200,json=lambda:{'access_token':'test-token','expires_in':'3600'})
        token,expiry=exchange_credentials(' api-user ','test-password')
        self.assertEqual(token,'test-token')
        self.assertGreater(expiry,time.time()+3500)
        self.assertEqual(post.call_args.args[0],'https://api.openf1.org/token')
        self.assertEqual(post.call_args.kwargs['data'],{'username':'api-user','password':'test-password'})
        self.assertEqual(post.call_args.kwargs['timeout'],(5,20))
        self.assertFalse(post.call_args.kwargs['allow_redirects'])

    @patch('services.openf1_auth.requests.post')
    def test_auth_error_never_displays_response_secrets(self,post):
        post.return_value=Mock(status_code=401,text='test-password test-token')
        with self.assertRaises(AuthenticationError) as error:
            exchange_credentials('api-user','test-password')
        self.assertNotIn('test-password',str(error.exception))
        self.assertNotIn('test-token',str(error.exception))

    @patch('services.openf1_auth.requests.post',side_effect=requests.RequestException('secret in debug error'))
    def test_network_error_is_sanitized(self,post):
        with self.assertRaises(AuthenticationError) as error:
            exchange_credentials('api-user','test-password')
        self.assertNotIn('secret',str(error.exception))

    @patch('services.openf1_service.fetch',return_value=[])
    def test_cache_is_separated_by_token_scope(self,fetch):
        openf1_service.historical.clear()
        with patch('services.openf1_service.get_access_token',return_value='token-a'):
            openf1_service.historical('drivers',(('session_key',1),))
            openf1_service.historical('drivers',(('session_key',1),))
        with patch('services.openf1_service.get_access_token',return_value='token-b'):
            openf1_service.historical('drivers',(('session_key',1),))
        self.assertEqual(fetch.call_count,2)
        openf1_service.historical.clear()


class AuthUI(unittest.TestCase):
    def app(self):
        app = AppTest.from_file(str(Path(__file__).resolve().parents[1]/'app.py'),default_timeout=20).run()
        return app.sidebar.toggle(key="show_live_login").set_value(True).run()

    @patch('components.live_connection.exchange_credentials',return_value=('session-only-token',time.time()+3600))
    def test_login_then_disconnect(self,exchange):
        app=self.app()
        next(w for w in app.text_input if w.label=='OpenF1 API username').set_value('api-user')
        next(w for w in app.text_input if w.label=='OpenF1 API password').set_value('test-password')
        next(b for b in app.button if b.label=='Connect live data').click().run()
        exchange.assert_called_once_with('api-user','test-password')
        access = app.session_state['_openf1_access']
        self.assertEqual(access.token,'session-only-token')
        self.assertNotIn(access.token, repr(access))
        self.assertEqual(len(app.exception),0)
        self.assertFalse(any('session-only-token' in m.value for m in app.markdown))
        next(b for b in app.button if b.label=='Disconnect OpenF1').click().run()
        self.assertNotIn('_openf1_access', app.session_state)
        self.assertEqual(len(app.exception),0)
        self.assertTrue(any(w.label=='OpenF1 API password' for w in app.text_input))

    @patch.dict('os.environ', {'OPENF1_ACCESS_TOKEN': 'shared-test-token'})
    def test_dashboard_does_not_inherit_a_server_token(self):
        app = self.app()
        self.assertNotIn('_openf1_access', app.session_state)
        fields = {w.label: w.proto.type for w in app.text_input}
        self.assertEqual(fields['OpenF1 API username'], 1)
        self.assertEqual(fields['OpenF1 API password'], 1)
        self.assertFalse(app.success)

    def test_token_can_be_pasted_without_restart(self):
        app=self.app()
        next(w for w in app.selectbox if w.label=='Connection method').set_value('Paste access token').run()
        next(w for w in app.text_input if w.label=='OpenF1 access token').set_value('Bearer manual-token')
        next(b for b in app.button if b.label=='Use token for this session').click().run()
        self.assertEqual(app.session_state['_openf1_access'].token,'manual-token')
        self.assertEqual(len(app.exception),0)

    def test_expired_token_returns_to_signin(self):
        app=AppTest.from_file(str(Path(__file__).resolve().parents[1]/'app.py'),default_timeout=20)
        app.session_state['_openf1_access'] = SessionAccess('old-token', time.time()-1)
        app.run()
        self.assertTrue(app.session_state['_openf1_expired'])
        self.assertTrue(any('expired' in i.value for i in app.info))
        self.assertEqual(len(app.exception),0)

if __name__=='__main__': unittest.main()
