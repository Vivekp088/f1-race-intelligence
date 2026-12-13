from pathlib import Path
import json
from utils.team_logos import logo_uri
import pandas as pd
import streamlit.components.v1 as components

_component=components.declare_component('pitwall_canvas',path=str(Path(__file__).resolve().parent))


def render(board,points,geometry,weather,messages,comparison,focus,received):
    def records(data):
        if data is None:return []
        return json.loads(pd.DataFrame(data).to_json(orient='records',date_format='iso'))
    board=board.copy()
    if 'team_name' in board:board['team_logo']=board.team_name.map(logo_uri)
    track,corners=geometry if geometry is not None else (None,None)
    return _component(data={'board':records(board),'points':records(points),'track':records(track),'corners':records(corners),'weather':weather,'messages':messages[-8:],'comparison':comparison,'focus':focus,'received':received},key='f1tv_movable_dashboard',default=None)
