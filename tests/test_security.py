from f1core.security import approved_radio_url


def test_only_approved_https_audio_urls():
    good = "https://livetiming.formula1.com/static/2023/TeamRadio/test.mp3"
    assert approved_radio_url(good) == good
    assert approved_radio_url("http://livetiming.formula1.com/test.mp3") is None
    assert approved_radio_url("https://evil.example/track.mp3") is None
    assert approved_radio_url("https://livetiming.formula1.com.evil.example/x.mp3") is None
    assert approved_radio_url("https://user:secret@livetiming.formula1.com/x.mp3") is None
    assert approved_radio_url("https://livetiming.formula1.com/x.pdf") is None
    assert approved_radio_url(None) is None
