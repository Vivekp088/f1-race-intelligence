from datetime import datetime,timezone
import streamlit as st
from services.openf1_auth import exchange_credentials,get_access_token,save_session,disconnect,AuthenticationError


def submit_login():
    try:
        token,expiry=exchange_credentials(st.session_state.get('openf1_username_input',''),st.session_state.get('openf1_password_input',''))
        save_session(token,expiry)
        st.session_state.pop('_openf1_login_error',None)
    except AuthenticationError as exc:
        st.session_state['_openf1_login_error']=str(exc)
    finally:
        st.session_state['openf1_password_input']=''
        st.session_state['openf1_username_input']=''


def submit_token():
    try:
        save_session(st.session_state.get('openf1_token_input',''))
        st.session_state.pop('_openf1_login_error',None)
    except AuthenticationError as exc:
        st.session_state['_openf1_login_error']=str(exc)
    finally:
        st.session_state['openf1_token_input']=''


def render():
    token=get_access_token()
    with st.expander('Live data connection',expanded=not bool(token)):
        if token:
            st.success('OpenF1 token configured')
            expiry=st.session_state.get('_openf1_expires_at')
            if expiry:
                st.caption('Sign in again after '+datetime.fromtimestamp(expiry,timezone.utc).strftime('%H:%M UTC')+'. Passwords are not retained.')
            else:
                st.caption('Provider verifies access when data is requested. If the token expires, sign in again.')
            st.button('Disconnect OpenF1',on_click=disconnect)
            return
        st.caption('Use your OpenF1 API credentials, supplied separately from your F1 TV or Apple account.')
        if st.session_state.get('_openf1_expired'):
            st.info('Your token expired. Sign in again to resume live updates.')
        error=st.session_state.get('_openf1_login_error')
        if error:
            st.warning(error)
        method=st.selectbox('Connection method',['OpenF1 username & password','Paste access token'])
        if method=='OpenF1 username & password':
            with st.form('openf1_login_form',clear_on_submit=True):
                st.text_input('OpenF1 API username',key='openf1_username_input',help='Use the API username from the OpenF1 signup email; it may differ from your email address.')
                st.text_input('OpenF1 API password',type='password',key='openf1_password_input')
                st.form_submit_button('Connect live data',on_click=submit_login)
        else:
            with st.form('openf1_token_form',clear_on_submit=True):
                st.text_input('OpenF1 access token',type='password',key='openf1_token_input')
                st.form_submit_button('Use token for this session',on_click=submit_token)
        st.caption('Credentials are sent only to api.openf1.org over HTTPS. Your password is cleared after submission; the access token stays in server memory for this browser session. Reconnect after expiry or server restart.')
        st.markdown('[Find your OpenF1 credentials](https://openf1.org/account) · [Access & subscription](https://openf1.org/#access)')
