import pandas as pd
import plotly.graph_objects as go

def race_map(frame: pd.DataFrame, track: pd.DataFrame, title: str) -> go.Figure:
    fig = go.Figure()
    fig.add_trace(go.Scatter(
        x=track["X"], y=track["Y"], mode="lines",
        line={"color": "#626F82", "width": 7}, name="Circuit", hoverinfo="skip"
    ))
    if not frame.empty:
        fig.add_trace(go.Scatter(
            x=frame["X"], y=frame["Y"], mode="markers+text",
            text=frame["Driver"], textposition="top center",
            textfont={"size": 10, "color": "#FFFFFF"},
            marker={"color": frame["Color"], "size": 13, "line": {"color": "#111111", "width": 1}},
            hovertemplate="%{text}<extra></extra>", name="Drivers",
        ))
    fig.update_layout(
        title=title, height=590, showlegend=False,
        margin={"t": 55, "b": 10, "l": 10, "r": 10},
        paper_bgcolor="#090C12", plot_bgcolor="#090C12",
        font={"color": "#FFFFFF"},
        xaxis={"visible": False},
        yaxis={"visible": False, "scaleanchor": "x", "scaleratio": 1},
    )
    return fig


