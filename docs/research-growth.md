# Research discovery and sharing

## G0 baseline on December 30, 2026

The live GitHub Pages sitemap listed 107 URLs. Research Lab was missing from it, with no canonical URL, Open Graph image or structured data. The home page already had Google verification markup. Public analytics already used consent controls, GA4, Clarity and Web Vitals. Replay and Demo already offered sharing. This change adds eight sitemap entries on that baseline, using the existing metadata generator. The private build blocks indexing and omits analytics.

A verification tag alone does not prove Search Console ownership or indexing. There was no authenticated traffic or search report available for this baseline. After release, check the existing property, submit the updated sitemap and inspect the five note URLs. Compare the last 28 complete days before launch with the first 28 complete days after launch for organic impressions, clicks, referral sessions and returning visitors. Report new study events separately because they have no historical baseline. Do not interpret consented traffic as total readership.

## G1 study sharing

Copy link preserves valid current controls and any selected chart point. Each study uses its static article card for social previews. Browsers open the interactive comparison when the article URL contains view=lab. The PNG and SVG buttons instead render the current data locally. Existing hash links still work.

Only on the public site with analytics consent, the existing tag receives research_open_study, research_note_link, research_share_open, research_copy_link, research_copy_summary, research_share, research_csv, research_svg, research_png, research_note_chart, research_press_image and research_media_kit. Use study_id for study breakdowns. Download events represent clicks. A copied link does not demonstrate a referral. Track the proportion of note readers who open a study and the proportion of study visitors who share or download. Use aggregate counts only.

## G2 publishing

Edit NOTES in scripts/research_notes.py and verify the matching series against the study data. Keep recorded timing, modeled results and missing measurements distinct. Each entry includes a finding, method, limitation, chart and links back to the underlying comparison. Update the chart caption, study IDs, and tests together when adding a new study. Build with python scripts/build_site.py and inspect research/notes/, research/notes/feed.xml and research/media/. The RSS links point to production even in preview. The ZIP includes a source list and study links. No external image service, mailing platform, scheduled job or subscription is required.
