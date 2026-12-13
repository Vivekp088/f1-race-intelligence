"""Session-local F1 account connection; never writes passwords or tokens to disk."""
import streamlit as st
from services.f1tv_service import sign_in


def disconnect():
    client=st.session_state.pop('_f1tv_stream',None)
    if client:client.stop()
    st.session_state.pop('_f1tv_token',None)
    st.session_state.pop('_f1tv_error',None)


def submit():
    try:
        token=sign_in(st.session_state.get('f1tv_email_input',''),st.session_state.get('f1tv_password_input',''))
        disconnect()
        st.session_state['_f1tv_token']=token
    except ValueError as exc:
        st.session_state['_f1tv_error']=str(exc)
    finally:
        st.session_state['f1tv_email_input']=''
        st.session_state['f1tv_password_input']=''


def render():
    token=st.session_state.get('_f1tv_token')
    if token and not token.is_valid():
        disconnect()
        st.session_state['_f1tv_error']='Your F1 login expired. Sign in again.'
        token=None
    with st.expander('Connect your F1 TV account',expanded=not bool(token)):
        if token:
            st.success('F1 account signed in')
            st.caption('Timing access is checked when the stream connects. Your password was cleared; the token stays in server memory for this browser session.')
            st.button('Sign out of F1 TV connection',on_click=disconnect)
        else:
            st.caption('Experimental timing client using your existing F1 account. No OpenF1 account is needed. Available data depends on your subscription and the provider.')
            if st.session_state.get('_f1tv_error'):
                st.warning(st.session_state['_f1tv_error'])
            with st.form('f1tv_account_form',clear_on_submit=True):
                st.text_input('F1 account email',key='f1tv_email_input')
                st.text_input('F1 account password',type='password',key='f1tv_password_input')
                st.form_submit_button('Sign in to F1 timing',on_click=submit)
            st.caption('FastF1 performs the F1 identity-provider login. Credentials are cleared after submission and are not saved. Additional verification, denied entitlements, or unsupported login flows stop the connection.')
            st.markdown('[Manage your F1 account](https://account.formula1.com/)')
