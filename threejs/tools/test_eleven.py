"""Run with python3 threejs/tools/test_eleven.py. No network or credentials."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch, MagicMock
import eleven

class AuditionTest(unittest.TestCase):
    def test_batch(self):
        audio = subprocess.check_output(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i',
            'sine=frequency=330:duration=0.5', '-f', 'mp3', 'pipe:1'])
        response = MagicMock()
        response.headers.get_content_type.return_value = 'audio/mpeg'
        response.read.return_value = audio
        env = {'ELEVENLABS_API_KEY': 'dummy-secret', 'ELEVENLABS_VOICE_RED': 'test-id'}
        with tempfile.TemporaryDirectory() as tmp, patch.object(eleven, 'OUT', Path(tmp)), \
                patch.dict(os.environ, env), patch.object(eleven, 'build_opener') as opener, \
                patch('sys.argv', ['eleven.py', 'red', 'engine', 'window']) as args:
            opener.return_value.open.return_value.__enter__.return_value = response
            eleven.main()
            opener.assert_not_called()
            args.append('--generate')
            eleven.main()
            eleven.main()
            self.assertEqual(opener.return_value.open.call_count, 3)
            index = (Path(tmp) / 'index.json').read_text()
            self.assertNotIn('dummy-secret', index)
            pack = json.loads(index)
            self.assertEqual(pack['red']['t'], 'Who put that THERE?!')
            self.assertTrue(pack['engine']['request']['loop'])
            self.assertFalse(pack['window']['request']['loop'])
            for clip in pack.values():
                self.assertGreater(clip['d'], .3)
                self.assertTrue((Path(tmp) / clip['file']).read_bytes().startswith(b'OggS'))

if __name__ == '__main__':
    unittest.main()
