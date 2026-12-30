# Security policy

## Supported source

Report vulnerabilities against the latest `main` branch. This project is community-maintained and does not promise an enterprise support SLA.

## Report a problem privately

Use the [private vulnerability report form](https://github.com/Vivekp088/f1-race-intelligence/security/advisories/new) under **Security**. Private vulnerability reporting is enabled. Never include passwords, API keys, account tokens, or personal information in a public issue. If private reporting is unavailable, open a generic issue requesting a private contact route **without including exploit details or secrets**.

Include the affected version or commit, a concise impact description, reproducible steps using harmless test data, and possible remediation. We aim to acknowledge reports promptly but do not promise a specific response or bounty. Coordinate disclosure with the maintainer before publishing technical details.

Scope: the public website, local application, build tools, APIs as integrated by this project, and repository automation. Report issues in third-party providers to their own maintainers. Do not run intrusive tests against live services, access another person's data, or bypass provider access controls.

## Credential safety

- Never commit `.env`, `.streamlit/secrets.toml`, session tokens, email/password pairs, cookies, or machine-specific home directories.
- OpenF1 and experimental F1 account timing are **distinct** connections. Neither connection grants access to DRM-protected race video.
- Interactive authentication tokens are intended to stay in server-side session memory. Do not copy them into logs, browser screenshots or source control.
- Local desktop telemetry listens only on loopback. Do not expose its port on the Internet.
- Data providers may rate-limit or deny access. Do not bypass these restrictions.

## If a secret has already been committed

1. **Immediately revoke or rotate it** with its provider.
2. Remove the secret from the current files and stop affected sessions.
3. Audit Git history, forks, released archives, CI logs, and cached artifacts. A new commit deleting a value **does not remove it from history**.
4. Coordinate any history rewrite with maintainers and collaborators; force-push only after reviewing impact.

## Data safety

Only public historical examples and synthetic fixtures should be in the repository. Keep provider media, paid timing streams, voice recordings, third-party graphics and private datasets out of source control unless explicit redistribution rights exist.

## Dependency and release safety

Code scanning, dependency and malware alerts, security updates, secret scanning and push protection are enabled in repository settings. Review advisories and actual CI results; scanning does not guarantee that software is vulnerability-free. Use least-privilege workflow permissions, no secrets in public artifacts, and focused PRs instead of bypassing review. Treat any new provider, dependency or asset as a source and licensing review.

## Image processing

The optional Python stack includes Pillow. Keep image processing limited to trusted
project assets. Avoid Pillow ImageMath and its native helper (GHSA-rr9w-vmjp-9cg9).
The static site runs without a Python image processor. The regression test checks Python sources and lab notebook code for direct imports,
wildcard imports from PIL, and attribute references to the affected APIs. It does
not inspect third-party code or dynamic imports.
Keep the advisory open until a patched version is available, the Intel Mac lock is
regenerated, and the dependency audit and dashboard tests pass.
