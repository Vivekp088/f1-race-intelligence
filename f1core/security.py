"""URL validation for optional provider-hosted team-radio audio."""
from urllib.parse import urlparse

ALLOWED_AUDIO_HOSTS = frozenset({
    "livetiming.formula1.com",
    "media.formula1.com",
    "api.openf1.org",
})


def approved_radio_url(value: object) -> str | None:
    """Accept only HTTPS audio URLs from known F1/OpenF1 hosts."""
    if not isinstance(value, str):
        return None
    try:
        url = urlparse(value.strip())
    except ValueError:
        return None
    if (
        url.scheme != "https"
        or url.hostname not in ALLOWED_AUDIO_HOSTS
        or url.username is not None
        or url.password is not None
        or url.port not in (None, 443)
        or not url.path.lower().endswith((".mp3", ".m4a", ".wav"))
    ):
        return None
    return value.strip()
