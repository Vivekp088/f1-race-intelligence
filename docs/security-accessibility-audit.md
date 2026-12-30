# Launch security and accessibility review

Reviewed 30 December 2026. This is a bounded review, not a penetration test or WCAG certification.

## Verified locally

- Built the public archive with the pinned historical data and circuit layouts.
- Audited 106 generated HTML documents for image alt attributes, duplicate IDs, missing document language, initially unnamed buttons/links and new-tab links without noopener/noreferrer. Fixed three unnamed controls in race analysis and replay; the repeat scan returned no findings in those categories.
- Confirmed all 98 alphabetized glossary term links resolve to generated lessons.
- Verified the production homepage contains the public Google ownership tag and a project social image. The tag is only added to public builds. Verify ownership and submit the sitemap after deployment; the tag is not a credential or API key.
- Restricted the OpenF1 JSON client to direct HTTPS requests to the expected provider's API origin, with no redirects or URL credentials. Unit tests use mocks and verify rejected destinations are never contacted.
- Suppressed the underlying provider exception in the historical demo's user-facing error chain.
- Reviewed existing radio URL allowlisting, redirect restrictions, bounded downloads and subprocess timeouts, as well as session-scoped tokens and credential-specific cache keys.

## Remaining checks

- Re-run the cross-platform and Pages checks on the exact PR head. Verify real keyboard focus, dialogs, search results, color contrast, mobile zoom/reflow, and representative VoiceOver/NVDA flows. Static markup checks do not establish compliance with WCAG 2.2 AA.
- Keep Dependabot's Pillow advisory GHSA-rr9w-vmjp-9cg9 open. GitHub currently lists no patched version. Existing regression protection rejects use of the affected ImageMath API; continue using trusted image inputs and review a patched release when available.
- Review broad Content Security Policy coverage and hosting-level headers in isolated staging before enforcing a new policy. GitHub Pages does not provide arbitrary server-header configuration; do not break scripts, charts, consented analytics or 3D modules merely to claim header coverage.
- Audit optional provider workflows using authorized test accounts only. Do not publish or store credentials in the repository, logs or browser-side storage.
- Continue testing authenticated Streamlit configurations on loopback and do not expose them directly to the internet.

No scheduled lab content, release dates or manifests were modified.
