# Security and privacy

| Surface | What to know |
| --- | --- |
| Public website | Static pages; no provider sign-in needed. Optional analytics follow the consent choices on the site. |
| Local Python dashboard | Runs on your machine, on loopback by default. Do not expose it directly to the internet. |
| Optional provider access | Use only your authorized account; credentials belong in your active session, not screenshots, logs or source control. |
| Historical data and caches | Treat downloaded files and serialized caches as untrusted unless obtained from a reviewed source. Do not share local caches. |

For a hosted Python instance, use an authenticated TLS reverse proxy, restrict network access and isolate user sessions. A public GitHub Pages site cannot enforce server-side access controls. The project is not an enterprise identity or security service.

Report vulnerabilities through [private reporting](https://github.com/Vivekp088/f1-race-intelligence/security/advisories/new). Read the [security policy](https://github.com/Vivekp088/f1-race-intelligence/blob/main/.github/SECURITY.md) for scope and safe disclosure. For non-security questions use [[Contribute]].
