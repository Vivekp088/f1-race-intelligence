# Engineering expansion · discovery and review plan

29 December 2026. The audit uses the deployed site and main at dcf3ef4. The coverage table tracks subject-level gaps before expansion. Existing means the core capability is available, partial means at least one adjacent explanation, data series or tool is available, planned identifies a future experiment, and missing identifies a gap in the educational treatment. A target identifies the content owner, not an independent application.

The live home, F1 Explained, Facts, R&D, teams, pit wall, practice, flags, telemetry, Garage, cockpit, history, FIA Checks, Labs preview, Studio, Replay, calendar and standings responded. History's private route is absent on production. Open work included only draft #63 at 8727746 on staging/engineering-labs. No open issues were returned. The feature starts at main. Compatibility review uses a separate private build with Phase C history and Phase D race context. The existing Python dashboard and local/cloud bundles stay unchanged.

| Work item | Priority | Milestone and reuse | Acceptance |
|---|---|---|---|
| E0 | First | Inventory production, branches and duplication | Subject matrix, dated baseline and risk owners |
| E1 | High | Expand Facts and R&D via shared illustrated entries. Keep the 13 original stories, vocabulary and course. | Rule by era, documented outcome, inline reading paths and accessible diagram |
| E2 | High | Extend Garage and Studio with operations, race control and decisions | Real document or replay, distinct actor, outcome and uncertainty |
| E3 | High | Extend Car History with seasonal records, engine names, organizational paths and economics | Reproducible F1DB import, classified GP cross-check, separate Sprint results |
| E4 | High | Layer controls on the same diagrams | Keyboard controls, units and bounded examples, no Labs code |
| E5 | Release gate | Search, mobile and theme checks, private regression, provenance and review | No changes to the release log. Manual approval required. |
| E6 | Parked | Dashboard data contract | Revisit after website signoff |

## Integration boundaries

The reference builder already wraps HTML, versions assets and creates the sitemap before wayfinding. Add a single install hook there. Keep old article URLs, the existing car model, credited photos, longitudinal acceleration processing and the FIA budget calculator. The 34 Labs keep the existing release check, January 1 opening and minimum three-day spacing. Until a module is in the validated manifest, route to the public preview only. No labs source tree, experiments, build bypass or schedule changes belong here.

Python standard library and small static records fit this workload. Use SVG for labeled views and native controls for local interactions. Keep the existing 3D scene on demand. The dataset has no need for a database service, SQL/WASM runtime, ML predictions, extra chart framework or new network permissions. Keep FastF1 and OpenF1 session evidence in Studio. The season table comes from F1DB. Jolpica, TracingInsights and TUM layouts add no independent evidence for sanctions or supplier totals. Never use scraped photos or re-host official PDFs.

Later dashboard candidates in order are constructor-season data, manufacturer comparisons, decisions by article, gap-aware longitudinal acceleration and replay comparisons, then budget sensitivities and CSV exports. Reuse the same record IDs, units, race boundaries and validation fixtures. Keep artwork and introductory controls in the browser.

## Verifying this change

Run the existing Python and Node suites, including tests/learn.test.cjs. After building, set STAGED_FILES to the absolute dist/pages directory and run `node tests/knowledge_browser.cjs` with TEST_ENGINE set to chromium, firefox or webkit. Optional AXE_CORE points at a local axe.min.js for the Chromium scan. GUIDE_SHOTS may point at a writable directory for screenshots. The browser harness intercepts all requests and reads staged bytes. No live timing credentials or external network are needed.

Each PSV record carries a slug, applicable season, reading sections, source IDs, drawing family and gated Lab. Read sources.json for the associated publisher and document. Illustration geometry is original and approximate. The hardware outline never asserts a team's internal geometry. A state change in an illustration carries no implied performance value. The two unidentified visual references remain open under halo-fins and monkey-seat. The decision index is curated, with adjudication and accepted breach agreements kept distinct. This version does not infer outcomes after a published decision.

The differential blends the inner and outer speed offsets at half track divided by radius. The example has a 1.6 m track and 20 m radius. Density uses exp(−height/8400 m). The wake indices subtract 33 and 48 times exp(−distance/2.5) from 100 for drag and load. These assumed curves illustrate direction only. The 2 s stop is a fictional sequence. G estimates continue to use the existing centered speed derivative with gap rejection.
