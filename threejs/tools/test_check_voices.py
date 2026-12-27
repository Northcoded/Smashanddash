import io
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
import check_voices


@patch.dict('os.environ', {'ELEVENLABS_API_KEY': 'test-secret'})
@patch('check_voices.build_opener')
class VoiceCheck(unittest.TestCase):
    def test_private(self, opener):
        call = opener.return_value.open
        call.return_value.__enter__.return_value.read.return_value = b'{"voices":[{"name":"private"}]}'
        with patch('sys.stdout', new_callable=io.StringIO) as output:
            check_voices.check()
            self.assertEqual(output.getvalue(), 'Voice access OK.\n')
        request = call.call_args.args[0]
        self.assertEqual(request.get_method(), 'GET')
        self.assertEqual(request.get_header('Xi-api-key'), 'test-secret')

    def test_denied(self, opener):
        opener.return_value.open.side_effect = HTTPError('', 403, 'private', {}, None)
        with self.assertRaisesRegex(SystemExit, '^Voice check HTTP 403. Check SMASH and Voices read access.$'):
            check_voices.check()

    def test_missing(self, opener):
        with patch.dict('os.environ', clear=True), self.assertRaisesRegex(SystemExit, 'Missing SMASH'):
            check_voices.check()
        opener.assert_not_called()


if __name__ == '__main__':
    unittest.main()
