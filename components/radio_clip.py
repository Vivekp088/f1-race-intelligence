"""Reusable audio/text view, with transcription performed only on explicit request."""
from hashlib import sha256
from urllib.parse import urlparse
import pandas as pd
import streamlit as st
from services.radio_transcription import cached_transcript,transcribe


def render_clip(clip,namespace,show_audio=True):
    url=clip.get('recording_url','')
    st.caption(str(clip.get('date','Timestamp unavailable')))
    if not isinstance(url,str) or urlparse(url).scheme!='https' or not urlparse(url).netloc:
        st.info('Recording URL unavailable.')
        return
    key=namespace+'_'+sha256(url.encode()).hexdigest()[:16]
    if show_audio:
        with st.expander('Listen to original recording',expanded=False):
            st.audio(url,format='audio/mpeg')
    try:
        data=cached_transcript(url)
        if data is None and st.button('Read transcript',key=key+'_read'):
            if data is None:
                with st.spinner('Transcribing locally…'):
                    data=transcribe(url)
        if data is not None:
            # Existing transcripts are visible on refresh without re-running recognition.
            st.markdown('**Automatic transcript**')
            st.write(data['text'])
            st.caption('Automatically generated from noisy radio. Names and technical terms may be wrong; speakers are not identified.')
            with st.expander('Timestamped subtitles'):
                st.dataframe(pd.DataFrame(data['segments']).rename(columns={'start':'Clip start','end':'Clip end','text':'Text'}),hide_index=True,width='stretch')
            a,b=st.columns(2)
            a.download_button('Download text',data['text'],file_name='team-radio.txt',mime='text/plain',key=key+'_txt')
            b.download_button('Download subtitles',data.get('srt',''),file_name='team-radio.srt',mime='application/x-subrip',key=key+'_srt')
        else:
            st.caption('Text is generated on request and saved locally. Subtitle times are relative to the recording.')
    except (ValueError,OSError) as exc:
        st.warning(f'Transcript unavailable: {exc}')
