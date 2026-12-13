from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from streamlit.testing.v1 import AppTest
from services.radio_transcription import parse_srt, validate_recording, transcribe, cached_transcript, cache_path

URL='https://livetiming.formula1.com/static/2025/race/TeamRadio/clip.mp3'
SRT='1\n00:00:00,200 --> 00:00:02,500\nBox this lap.\n\n2\n00:00:03,000 --> 00:00:04,000\nCopy.\n'


class RadioTranscriptionTests(unittest.TestCase):
    def test_subtitle_timestamps_and_multiline_text(self):
        result=parse_srt(SRT)
        self.assertEqual(len(result),2)
        self.assertEqual(result[0],{'start':'00:00:00,200','end':'00:00:02,500','text':'Box this lap.'})
        self.assertEqual(parse_srt(''),[])

    def test_download_rejects_untrusted_urls(self):
        for url in ['http://livetiming.formula1.com/static/a.mp3','https://evil.example/a.mp3','https://livetiming.formula1.com.evil.example/static/a','https://livetiming.formula1.com/private/a']:
            with self.assertRaises(ValueError): validate_recording(url)

    def test_cache_avoids_audio_download_and_recognition(self):
        data={'text':'Box this lap.','segments':parse_srt(SRT),'srt':SRT}
        import json
        with tempfile.TemporaryDirectory() as folder,patch('services.radio_transcription.CACHE',Path(folder)),patch('services.radio_transcription.download_recording') as download:
            cache_path(URL).write_text(json.dumps(data))
            self.assertEqual(transcribe(URL),data)
            download.assert_not_called()

    def test_corrupt_cache_does_not_invent_text(self):
        with tempfile.TemporaryDirectory() as folder,patch('services.radio_transcription.CACHE',Path(folder)):
            cache_path(URL).write_text('bad json')
            self.assertIsNone(cached_transcript(URL))

    def test_read_transcript_renders_text_and_subtitle_download(self):
        script='''
from components.radio_clip import render_clip
render_clip({'date':'2025-03-16T04:01:00Z','recording_url':'https://livetiming.formula1.com/static/2025/race/TeamRadio/clip.mp3'},'test')
'''
        data={'text':'Box this lap.','segments':parse_srt(SRT),'srt':SRT}
        with patch('components.radio_clip.cached_transcript',return_value=None),patch('components.radio_clip.transcribe',return_value=data) as recognizer:
            app=AppTest.from_string(script).run()
            recognizer.assert_not_called()
            next(b for b in app.button if b.label=='Read transcript').click().run()
            recognizer.assert_called_once_with(URL)
            self.assertTrue(any('Box this lap.' in m.value for m in app.markdown))
            self.assertEqual(len(app.get('download_button')),2)
            self.assertEqual(len(app.exception),0)

if __name__=='__main__': unittest.main()
