# Website release checks

This website update groups the engineering guide into eight modules and adds the historical results browser, the saved replay clock and weekend context. The guide has 47 topics. Engineering Labs follows its own release schedule. No lab entry changes with this release.

## Reproduce the build

Use Python 3.11 and Node 24. Use the exact F1DB CSV and circuit archive URLs from the website workflow. Set F1_HISTORY_CSV and F1_LAYOUTS to the downloaded file paths. The exporter verifies their SHA-256 digests and the existing website timing files. Keep those input archives outside the deployed tree.

```sh
python -m pytest -q
python -m ruff check .
python scripts/check_tracked_files.py
python scripts/build_site.py --private --history-csv "$F1_HISTORY_CSV" --context-layouts "$F1_LAYOUTS"
export STAGED_FILES="$PWD/dist/pages" PHASE_C_DIR="$PWD/dist/pages"
node tests/phase_c_acceptance.cjs
node --test tests/history_model.test.cjs tests/replay_clock.test.cjs tests/learn.test.cjs
```

Install Playwright, its browsers and axe-core as in the website workflow. Set AXE_CORE to the path of axe.min.js for the accessibility scans. Run these tests against the same private build.

```sh
for browser in chromium firefox webkit
do
  export TEST_ENGINE="$browser" LEARN_BROWSER="$browser"
  node tests/release_browser.cjs
  node tests/phase_d_browser.cjs
  node tests/engineering_modules.cjs
  node tests/knowledge_browser.cjs
  node tests/layout_regression.cjs
  node tests/learn_browser.cjs
done
```

The public build uses the same two verified inputs with `--release`. The unqualified build remains available for offline development. The history screen omits analytics. An optional data file is processed locally in the browser. Weather requests require a user action. The workflow builds the public candidate independently, then adds the reviewed standings and logos before running the remaining JavaScript and privacy checks. Private deployment files and local research inputs stay out of the public artifact.

## Release criteria

- Check all 1,172 race selections, 27,797 result rows and 93 saved sessions. A missing lap or unreadable source should produce a clear unavailable state.
- Open 2024 Imola, switch to the 1950 season and return to Imola. Open the saved Norris lap 54 and follow the archive return link. Repeat with VoiceOver on iPhone Safari at native 200% zoom. Record the model, OS, date, focus order, table announcements and any clipping.
- Check beginner tips in both replay layouts. Inspect the wind tunnel guides, Component menu, touch controls and Car anatomy heading between 320 and 2,048 CSS pixels.
- Verify that the separate Labs schedule is unchanged. Check attribution, privacy choices, keyboard access, the access policy on private staging and the contents of the public artifact.
- Require all pull request checks, the physical device review and release approval before merging. After publication, verify the new pages, the archive return link and the production privacy controls.

## Recovery

Keep the previous good commit and a tested private snapshot available. If a public regression appears, revert the integrated change in a reviewed pull request. Run the site and cross-platform checks on the revert, then verify the previous public build and saved URLs. A private staging archive is unsuitable for public recovery.
