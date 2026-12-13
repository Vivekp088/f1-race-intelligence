"""Presentation components for the race workspace. Provider text is escaped."""
from html import escape
import pandas as pd
import streamlit as st
from utils.command_center import team_color, format_seconds
from components.timing_tower import TYRES


def theme():
    st.html('''<style>
[data-testid="stAppViewContainer"]{background:radial-gradient(ellipse at top right,#182236 0%,#090d15 48%)}
.block-container{max-width:1900px;padding-top:1.2rem;padding-bottom:2rem}
h1{font-size:1.8rem!important} h3{font-size:1.15rem!important} h4{font-size:.88rem!important;letter-spacing:1.1px;color:#c5d0e1}
[data-testid="stMetric"]{border:1px solid #293449;border-top:2px solid #e34a50;background:#111a28;border-radius:10px;padding:12px}
[data-testid="stMetricValue"]{font-size:1.65rem!important;font-variant-numeric:tabular-nums}
[data-testid="stVerticalBlockBorderWrapper"]{border-radius:12px}
.pw-header{display:flex;align-items:center;justify-content:space-between;gap:16px;border:1px solid #2a374d;border-left:4px solid #f04452;border-radius:12px;padding:18px 22px;background:linear-gradient(110deg,#1b2436,#101724);margin:10px 0 18px}
.pw-eyebrow{font:600 10px ui-monospace,monospace;letter-spacing:2px;color:#9baec9;margin-bottom:6px}.pw-title{font-size:24px;font-weight:800;letter-spacing:-.5px;color:#f2f5fa}.pw-meta{font:12px ui-monospace,monospace;color:#a9bad1;margin-top:6px}
.pw-badge{display:inline-flex;align-items:center;gap:7px;border:1px solid #466179;border-radius:30px;color:#8bdcc7;padding:7px 12px;font:600 10px ui-monospace,monospace;letter-spacing:1px;white-space:nowrap}
.pw-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:8px 0 12px}.pw-driver{background:#131d2c;border:1px solid #29364b;border-radius:9px;padding:12px}.pw-driver.selected{border-color:#f04452;background:#202438}
.pw-driver-name{font:700 12px ui-monospace,monospace;color:#f2f5fa}.pw-tyre{display:inline-grid;place-items:center;width:27px;height:27px;border:3px solid var(--tyre);border-radius:50%;color:var(--tyre);font:800 12px ui-monospace,monospace;margin:10px 7px 7px 0}.pw-small{font:11px ui-monospace,monospace;color:#aabbd2}.pw-sectors{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:12px 0}.pw-sector{border:1px solid #35425b;border-top:3px solid #9d79f2;border-radius:8px;background:#131d2c;padding:12px}.pw-sector strong{display:block;font:700 22px ui-monospace,monospace;color:#f0f4fc;margin-top:8px}
@media(max-width:700px){.pw-header{align-items:flex-start;flex-direction:column}.pw-title{font-size:20px}.pw-grid{grid-template-columns:repeat(2,1fr)}}
</style>''')


def session_banner(record,cutoff,live,source_label=None):
    title=escape(str(record.get('location','Grand Prix')))
    name=escape(str(record.get('session_name','Session')))
    badge=escape(source_label) if source_label else 'LIVE MODE · POLLED' if live else 'HISTORICAL EXPLORER'
    st.html(f'<div class="pw-header"><div><div class="pw-eyebrow">F1 RACE INTELLIGENCE / COMMAND CENTER</div><div class="pw-title">{title} <span style="color:#7e91ad">/ {name}</span></div><div class="pw-meta">{cutoff.strftime("%d %b %Y · %H:%M:%S UTC")}</div></div><div class="pw-badge">● {badge}</div></div>')


def tyre_grid(board,focus):
    cards=[]
    for row in board.to_dict('records'):
        name=escape(str(row.get('name_acronym') or row['driver_number']))
        compound=row.get('compound')
        compound=str(compound) if pd.notna(compound) else 'UNKNOWN'
        color=TYRES.get(compound,'#8494ac')
        age=row.get('estimated_tyre_laps')
        age=f'{int(age)} laps*' if pd.notna(age) else 'Age unknown'
        selected=' selected' if row['driver_number']==focus else ''
        cards.append(f'<div class="pw-driver{selected}"><div class="pw-driver-name" style="color:{team_color(row.get("team_colour"))}">{name}</div><span class="pw-tyre" style="--tyre:{color}" title="{escape(compound)}">{escape(compound[:1])}</span><span class="pw-small">{escape(age)}</span><div class="pw-small">{escape(compound)}</div></div>')
    st.html('<div class="pw-grid">'+''.join(cards)+'</div>')


def sector_cards(row):
    cards=[]
    for number in range(1,4):
        value=format_seconds(row.get(f'duration_sector_{number}',float('nan')))
        cards.append(f'<div class="pw-sector"><span class="pw-small">SECTOR {number}</span><strong>{escape(value)}</strong></div>')
    st.html('<div class="pw-sectors">'+''.join(cards)+'</div>')
