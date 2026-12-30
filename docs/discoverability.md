# Discoverability, contributions and launch

## Search and sharing

The primary public URL is https://vivekp088.github.io/f1-race-intelligence/. Use this address consistently. Keep each indexable route's title, description, canonical URL and share metadata aligned. Publish the sitemap only from the approved build; never submit a staging URL. Use Google Search Console to verify the URL-prefix property (owner access required), submit sitemap.xml and inspect the landing page, Race Workspace, Garage and Learn pages. Do not promise ranking or indexing. Monitor impressions and clicks separately from GitHub clones and forks.

## Earn adoption

- Show real, reproducible examples with public data and clear limitations.
- Link the project from relevant race-analysis posts and learning resources. Invite relevant FastF1/OpenF1 and Formula Student communities to try it, without spamming or implying endorsement.
- Maintain a few focused beginner issues with reproducible steps and acceptance criteria. Invite questions in Discussions.
- Publish meaningful release notes and short demo clips. Keep existing release gates and the lab schedule intact.
- Measure stars, forks, unique cloners, referring pages and consented website usage; avoid purchased signals or automated traffic.

## Commit and review conventions

Use one focused change per commit. Write an imperative subject, preferably under 72 characters, with optional type and scope (`fix(replay): handle missing lap samples`). Explain why, tradeoffs and tests in the body only when useful. Squash reviewed PRs into a single meaningful main-branch commit. Do not rewrite shared Git history or manufacture contributor activity.

## Security and accessibility

Keep the static site separate from account access. Streamlit remains a local-first app; require authentication, TLS, isolation and resource limits for any deployment outside loopback. Review dependencies, provider secrets, cache trust boundaries and CI permissions. For GitHub Pages, server-level security headers require a hosting layer that supports them; a meta policy does not replace HTTP headers.

Test keyboard navigation, visible focus, screen-reader announcements, mobile layouts, contrast, reduced motion, and representative performance before publishing. Automated checks do not certify WCAG conformance.
