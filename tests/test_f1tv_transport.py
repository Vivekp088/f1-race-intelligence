import unittest
from unittest.mock import patch,Mock
import requests
from services.f1tv_transport import F1TimingConnection,TimingConnectionError
from services.f1tv_service import F1TVStream

PAYLOAD={'connectionId':'connection-id','availableTransports':[{'transport':'WebSockets','transferFormats':['Text','Binary']}]}


class TransportTests(unittest.TestCase):
    def connection(self):
        return F1TimingConnection(lambda:'test-token',headers={'Authorization':'Bearer test-token'})

    @patch('services.f1tv_transport.requests.Session')
    def test_legacy_negotiate_without_version_succeeds(self,http):
        response=Mock(status_code=200,json=lambda:PAYLOAD)
        response.cookies.get.return_value='affinity'
        http.return_value.__enter__.return_value.post.return_value=response
        connection=self.connection()
        result=connection._negotiate()
        self.assertEqual(result.negotiate_version,0)
        self.assertEqual(result.connection_id,'connection-id')
        self.assertTrue(connection.url.endswith('?id=connection-id'))
        call=http.return_value.__enter__.return_value.post.call_args
        self.assertEqual(call.kwargs['timeout'],(5,20))
        self.assertFalse(call.kwargs['allow_redirects'])
        self.assertEqual(call.kwargs['headers']['Authorization'],'Bearer test-token')

    @patch('services.f1tv_transport.requests.Session')
    def test_rejection_reports_status_without_retries(self,http):
        http.return_value.__enter__.return_value.post.return_value=Mock(status_code=403,text='SECRET TOKEN')
        with self.assertRaises(TimingConnectionError) as error:self.connection()._negotiate()
        self.assertEqual(error.exception.status,403)
        self.assertNotIn('SECRET',str(error.exception))
        self.assertEqual(http.return_value.__enter__.return_value.post.call_count,1)

    @patch('services.f1tv_transport.requests.Session')
    def test_tls_is_not_disabled(self,http):
        http.return_value.__enter__.return_value.post.side_effect=requests.exceptions.SSLError('secret details')
        with self.assertRaises(TimingConnectionError) as error:self.connection()._negotiate()
        self.assertEqual(error.exception.code,'tls')
        self.assertTrue(self.connection().ssl_context.check_hostname)

    def test_diagnostics_never_include_raw_exception(self):
        stream=F1TVStream(None)
        stream._set_stage('WebSocket handshake')
        stream._record_failure(RuntimeError('https://example.com?access_token=SECRET'))
        snapshot=stream.snapshot()
        self.assertNotIn('SECRET',str(snapshot))
        self.assertEqual(snapshot['diagnostics']['stage'],'WebSocket handshake')
        self.assertEqual(snapshot['diagnostics']['exception_type'],'RuntimeError')

    @patch('services.f1tv_transport.requests.Session')
    def test_token_is_required(self,http):
        connection=F1TimingConnection(lambda:'test-token')
        with self.assertRaises(TimingConnectionError):connection._negotiate()
        http.assert_not_called()

if __name__=='__main__':unittest.main()
