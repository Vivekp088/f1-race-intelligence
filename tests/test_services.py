import unittest
from unittest.mock import patch, Mock
import requests
from services.http import get_json
from services.openf1_service import fetch


class ServiceTests(unittest.TestCase):
    def test_unknown_endpoint_rejected(self):
        with self.assertRaises(ValueError): fetch('../secrets', ())

    @patch('services.openf1_service.time.sleep')
    @patch('services.openf1_service.get_json', return_value=[])
    def test_location_endpoint_reaches_provider(self, request, sleep):
        params=(('session_key',9693),('date>','2025-03-16T04:59:48'),('date<','2025-03-16T05:00:00'))
        self.assertEqual(fetch('location', params), [])
        self.assertEqual(request.call_args.args[0], 'https://api.openf1.org/v1/location')
        self.assertEqual(request.call_args.args[1], dict(params))

    @patch('services.http.client')
    def test_rate_limit_does_not_leak_token(self, factory):
        response = Mock(status_code=429)
        factory.return_value.__enter__.return_value.get.return_value=response
        with self.assertRaisesRegex(ValueError, 'rate limit'):
            get_json('https://example.com', headers={'Authorization':'secret'})

    @patch('services.http.client')
    def test_access_denial_is_actionable(self, factory):
        factory.return_value.__enter__.return_value.get.return_value=Mock(status_code=401)
        with self.assertRaisesRegex(ValueError, 'subscription'):
            get_json('https://example.com')

    @patch('services.http.client')
    def test_provider_does_not_follow_redirects_with_credentials(self, factory):
        get = factory.return_value.__enter__.return_value.get
        get.return_value = Mock(status_code=307)
        with self.assertRaisesRegex(ValueError, 'HTTP 307'):
            get_json('https://api.openf1.org/v1/drivers', headers={'Authorization': 'Bearer example-token'})
        self.assertFalse(get.call_args.kwargs['allow_redirects'])
        get.assert_called_once()

    @patch('services.http.client')
    def test_provider_network_error_hides_request_details(self, factory):
        get = factory.return_value.__enter__.return_value.get
        get.side_effect = requests.ConnectionError('request containing example-secret')
        with self.assertRaisesRegex(ValueError, 'could not be reached') as error:
            get_json('https://api.openf1.org/v1/drivers')
        self.assertNotIn('example-secret', str(error.exception))
        self.assertTrue(error.exception.__suppress_context__)

if __name__ == '__main__': unittest.main()
