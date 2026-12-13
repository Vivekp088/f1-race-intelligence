"""Session bests from the provider's personal-best fields, never current sectors."""
import pandas as pd
import streamlit as st

FIELDS=[('Fastest lap','best_lap_duration'),('Fastest S1','best_sector_1'),('Fastest S2','best_sector_2'),('Fastest S3','best_sector_3')]

def bests(board):
    result=[]
    for label,key in FIELDS:
        values=pd.to_numeric(board[key],errors='coerce') if key in board else pd.Series(dtype=float)
        valid=values.loc[values.gt(0)]
        if valid.empty:result.append((label,'—','Awaiting reported best'))
        else:
            value=valid.min()
            names=' / '.join(board.loc[values.eq(value),'name_acronym'].astype(str))
            text=f'{int(value//60)}:{value%60:06.3f}' if key=='best_lap_duration' else f'{value:.3f}s'
            result.append((label,text,names))
    return result

def render(board):
    st.markdown('#### SESSION BESTS')
    for cell,(label,value,driver) in zip(st.columns(4),bests(board)):
        cell.metric(label,value)
        cell.caption(driver)
    st.caption('Reported personal bests for this session. Fastest sectors may come from different laps; they do not form an actual lap time.')
