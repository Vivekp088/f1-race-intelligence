"""A compact, escaped HTML timing tower without Pandas Styler's plotting imports."""
from html import escape
from utils.team_logos import logo_html
import pandas as pd
from utils.command_center import sector_styles, team_color

TYRES={'SOFT':'#ff515b','MEDIUM':'#ffd166','HARD':'#e8edf5','INTERMEDIATE':'#52d496','WET':'#49a5ff'}
HEADERS={
 'position':'P','name_acronym':'DRIVER','gap_to_leader':'LEADER','interval':'AHEAD',
 'lap_number':'LAP','lap_duration':'LAST LAP','best_lap_duration':'BEST LAP', 'duration_sector_1':'S1',
 'duration_sector_2':'S2','duration_sector_3':'S3','compound':'TYRE',
 'estimated_tyre_laps':'AGE*','pit_visits':'PITS'}


def tower_html(board,laps,focus=None):
    columns=[c for c in HEADERS if c in board]
    styles=sector_styles(board,laps)
    rows=[]
    for index,row in board.iterrows():
        cells=[]
        for column in columns:
            value=row.get(column)
            style=styles.loc[index,column]
            if column=='name_acronym':
                style+=f'color:{team_color(row.get("team_colour"))};font-weight:800;'
            if column=='compound':
                style+=f'color:{TYRES.get(value,"#a6b0c4")};font-weight:800;'
            if value is None or pd.isna(value):
                text='—'
            elif column in ['best_lap_duration','lap_duration','duration_sector_1','duration_sector_2','duration_sector_3']:
                text=f'{float(value):.3f}'
            elif column in ['position','lap_number','estimated_tyre_laps','pit_visits']:
                text=str(int(value))
            else:
                text=str(value)
            badge=logo_html(row.get('team_name')) if column=='name_acronym' else ''
            cells.append(f'<td style="{style}">{badge}{escape(text)}</td>')
        selected=' class="focus"' if row.get('driver_number')==focus else ''
        rows.append(f'<tr{selected}>'+''.join(cells)+'</tr>')
    headings=''.join(f'<th scope="col">{escape(HEADERS[c])}</th>' for c in columns)
    return '''<style>
.f1-tower{overflow:auto;max-height:590px;border:1px solid #29364c;border-radius:10px;background:#101725}
.f1-tower table{border-collapse:collapse;width:100%;font:12px ui-monospace,SFMono-Regular,Menlo,monospace;white-space:nowrap;color:#e8edf5;font-variant-numeric:tabular-nums}
.f1-tower th{position:sticky;top:0;background:#1a2538;color:#94a6c0;font-size:10px;letter-spacing:.7px;padding:13px 9px;text-align:right;z-index:1}
.f1-tower td{padding:13px 9px;text-align:right;border-bottom:1px solid #202d40}
.f1-tower tr:nth-child(even){background:#131e2e}.f1-tower tr:hover{background:#26334a}.f1-tower .focus{box-shadow:inset 3px 0 #e10600;background:#20283a}
</style><div class="f1-tower" role="region" aria-label="Race timing tower" tabindex="0"><table><thead><tr>'''+headings+'</tr></thead><tbody>'+''.join(rows)+'</tbody></table></div>'
