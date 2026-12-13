"""On-demand local radio speech recognition. No cloud transcription or invented text."""
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlparse
import json
import re
import shutil
import subprocess
import tempfile
import threading
import wave
from services.http import client

ROOT=Path(__file__).resolve().parents[1]
ENGINE=ROOT/'upstream/whisper.cpp/build/bin/whisper-cli'
MODEL=ROOT/'upstream/whisper.cpp/models/ggml-tiny.en.bin'
CACHE=ROOT/'.radio-cache'
_LOCK=threading.Lock()
MAX_BYTES=20*1024*1024


def validate_recording(url):
    parsed=urlparse(url)
    if parsed.scheme!='https' or parsed.hostname!='livetiming.formula1.com' or parsed.port not in (None,443) or parsed.username or parsed.password or not parsed.path.startswith('/static/'):
        raise ValueError('Transcription accepts only official HTTPS F1 recording URLs supplied by OpenF1.')


def cache_path(url):
    validate_recording(url)
    version=f'{MODEL.stat().st_size}:{MODEL.stat().st_mtime_ns}' if MODEL.exists() else 'missing'
    key=sha256(f'whisper.cpp-v1.7.6:tiny.en:en:v1:{version}:{url}'.encode()).hexdigest()
    return CACHE/f'{key}.json'


def cached_transcript(url):
    path=cache_path(url)
    if not path.exists():
        return None
    try:
        data=json.loads(path.read_text())
        return data if isinstance(data,dict) and isinstance(data.get('text'),str) and isinstance(data.get('segments'),list) else None
    except (ValueError,OSError):
        return None


def parse_srt(text):
    segments=[]
    for block in re.split(r'\n\s*\n',text.replace('\r\n','\n').strip()):
        lines=block.strip().splitlines()
        stamp=next((i for i,line in enumerate(lines) if ' --> ' in line),None)
        if stamp is None:
            continue
        match=re.fullmatch(r'(\d{2,}:\d{2}:\d{2},\d{3}) --> (\d{2,}:\d{2}:\d{2},\d{3})',lines[stamp].strip())
        if not match:
            continue
        caption=' '.join(line.strip() for line in lines[stamp+1:]).strip()
        if caption:
            segments.append({'start':match[1],'end':match[2],'text':caption})
    return segments


def download_recording(url,target):
    validate_recording(url)
    with client() as http, http.get(url,timeout=(5,30),stream=True,allow_redirects=False) as response:
        if response.status_code!=200:
            raise ValueError(f'Radio recording is unavailable (HTTP {response.status_code}).')
        length=response.headers.get('Content-Length')
        if length and int(length)>MAX_BYTES:
            raise ValueError('Radio recording exceeds the 20 MB limit.')
        size=0
        with target.open('wb') as output:
            for chunk in response.iter_content(65536):
                size+=len(chunk)
                if size>MAX_BYTES:
                    raise ValueError('Radio recording exceeds the 20 MB limit.')
                output.write(chunk)
        if not size:
            raise ValueError('The radio recording is empty.')


def transcribe(url):
    validate_recording(url)
    with _LOCK:
        existing=cached_transcript(url)
        if existing is not None:
            return existing
        ffmpeg=shutil.which('ffmpeg')
        if not ENGINE.is_file() or not MODEL.is_file() or not ffmpeg:
            raise ValueError('Local transcription is not installed. Run bash scripts/setup/setup_radio_local.sh in the project terminal.')
        with tempfile.TemporaryDirectory(prefix='f1-radio-') as directory:
            folder=Path(directory)
            audio,wav,prefix=folder/'clip.mp3',folder/'clip.wav',folder/'transcript'
            download_recording(url,audio)
            try:
                converted=subprocess.run([ffmpeg,'-nostdin','-hide_banner','-loglevel','error','-i',str(audio),'-t','121','-ar','16000','-ac','1','-c:a','pcm_s16le',str(wav)],capture_output=True,timeout=45)
                if converted.returncode:
                    raise ValueError('This recording could not be decoded as audio.')
                with wave.open(str(wav)) as source:
                    duration=source.getnframes()/source.getframerate()
                if duration>120:
                    raise ValueError('This clip is longer than the 120-second local transcription limit.')
                result=subprocess.run([str(ENGINE),'-m',str(MODEL),'-f',str(wav),'-l','en','-t','2','-ng','-np','-sns','-otxt','-osrt','-of',str(prefix)],capture_output=True,timeout=180)
                if result.returncode:
                    raise ValueError('Local speech recognition failed. Retry the clip or check the local engine installation.')
            except subprocess.TimeoutExpired as exc:
                raise ValueError('Local transcription timed out. Try a shorter recording.') from exc
            txt=prefix.with_suffix('.txt')
            srt=prefix.with_suffix('.srt')
            if not txt.exists() or not srt.exists():
                raise ValueError('The transcription engine returned no transcript files.')
            text=txt.read_text().strip()
            subtitles=srt.read_text()
            if not text or not parse_srt(subtitles):
                raise ValueError('No intelligible speech was detected. No transcript was saved.')
            data={'text':text,'srt':subtitles,'segments':parse_srt(subtitles),'model':'tiny.en','source':'Automatic local transcription (whisper.cpp)','duration_seconds':duration}
            CACHE.mkdir(exist_ok=True)
            destination=cache_path(url)
            temporary=destination.with_suffix('.tmp')
            temporary.write_text(json.dumps(data))
            temporary.replace(destination)
            return data
