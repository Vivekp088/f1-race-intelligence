"""Locally cached official 2026 team marks; unknown/historical teams use color styling."""
import base64
from functools import lru_cache
from pathlib import Path

ALIASES={'redbull':'redbullracing','redbullracing':'redbullracing','haas':'haasf1team','haasf1team':'haasf1team','rb':'racingbulls','racingbulls':'racingbulls','astonmartin':'astonmartin','mercedes':'mercedes','ferrari':'ferrari','mclaren':'mclaren','alpine':'alpine','audi':'audi','williams':'williams','cadillac':'cadillac'}

@lru_cache(maxsize=64)
def logo_uri(team):
    key=''.join(c for c in str(team).lower() if c.isalnum())
    slug=ALIASES.get(key)
    path=Path(__file__).resolve().parents[1]/'assets'/'team-logos'/f'{slug}.webp'
    return 'data:image/webp;base64,'+base64.b64encode(path.read_bytes()).decode() if slug and path.is_file() else ''

def logo_html(team):
    uri=logo_uri(team)
    return f'<img src="{uri}" alt="" style="width:24px;height:20px;object-fit:contain;vertical-align:middle;margin-right:7px">' if uri else ''
