import unittest
from unittest.mock import patch, Mock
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

if __name__ == '__main__': unittest.main()
