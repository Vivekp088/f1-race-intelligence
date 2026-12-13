# Security

## Credentials

- Use OpenF1 credentials **only** via local environment variables or git-ignored Streamlit secrets.
- Do not commit `.env`, `.streamlit/secrets.toml`, tokens, session cookies, usernames tied to personal identity, or passwords.
- OpenF1 authentication occurs server-side. If publishing Streamlit publicly, configure credentials through the hosting provider's secret manager, not in code.
- F1 TV login details are **not used** by this application. There is no supported integration with F1 TV accounts.
- The locally connected F1 Race Replay bridge listens on `127.0.0.1:9999` only. Do not expose this port to the public Internet.
- Team radio URLs are accepted only from known HTTPS F1/OpenF1 domains.

## Reporting

If a credential or personal detail is accidentally committed, remove it from the working tree, revoke/rotate the affected credential, and treat Git history and forks as potential copies. Deleting a file or replacing its content in a new commit **does not erase historical Git commits**. Review any Git history rewrite carefully before attempting it.

Please report vulnerabilities privately to the repository owner rather than opening an issue containing a secret.

## Data usage

Respect upstream API rate limits, individual package licenses, and data-provider terms. No mechanism for bypassing subscriptions, paywalls, digital rights management or unauthorized access is implemented.
