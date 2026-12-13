"""Streamlit controls for a session-local F1 TV timing connection."""

import streamlit as st

from services.f1tv_service import sign_in

F1_ACCOUNT = 'https://account.formula1.com/#/en/login'
F1_SIGN_UP = 'https://account.formula1.com/#//register'
F1_TV = 'https://f1tv.formula1.com/'


def disconnect():
    token_keys = ('_f1tv_token', '_f1tv_error', 'f1tv_email_input', 'f1tv_password_input')
    for key in token_keys:
        st.session_state.pop(key, None)
    stream = st.session_state.pop('_f1tv_stream', None)
    if stream:
        stream.stop()


def submit():
    email = st.session_state.pop('f1tv_email_input', '')
    password = st.session_state.pop('f1tv_password_input', '')
    try:
        token = sign_in(email, password)
    except ValueError:
        st.session_state['_f1tv_error'] = (
            'F1 sign-in was unsuccessful. Check your account in the official F1 TV app and try again.'
        )
        return
    disconnect()
    st.session_state['_f1tv_token'] = token


def render():
    token = st.session_state.get('_f1tv_token')
    if token and not token.is_valid():
        disconnect()
        st.session_state['_f1tv_error'] = 'Your F1 session expired. Sign in again to reconnect.'
        token = None

    with st.expander('F1 TV account', expanded=not bool(token)):
        if token:
            st.success('Signed in for F1 timing')
            st.button('Sign out of F1 TV connection', on_click=disconnect)
            st.caption('Signing out stops local timing and removes its token. To sign out of the F1 TV website, use its account menu.')
        else:
            st.caption('Connect your existing F1 account to this experimental timing client. Timing availability depends on your account and the provider.')
            if error := st.session_state.get('_f1tv_error'):
                st.warning(error)
            with st.form('f1tv_account_form', clear_on_submit=True):
                st.text_input('F1 account email', type='password', key='f1tv_email_input')
                st.text_input('F1 account password', type='password', key='f1tv_password_input')
                st.form_submit_button('Sign in to F1 timing', on_click=submit)
            st.caption('Email and password are cleared on submission. The timing token is kept in memory for this session.')
        st.link_button('Sign in or manage your account on Formula 1', F1_ACCOUNT)
        st.link_button('Create an F1 account', F1_SIGN_UP)
        st.link_button('Open official F1 TV', F1_TV)
