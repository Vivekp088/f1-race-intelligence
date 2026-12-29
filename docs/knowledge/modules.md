# Engineering guide

29 December 2026 · Private design review

The homepage discovery card, Learn menu, Garage menu and F1 Explained all link to the same guide. The homepage keeps its existing hero and upcoming race. The private review banner has been removed. No extra top-level menu is needed.

## How to explore

Open the engineering guide and choose a subject. Selecting a card filters the list to that module. The browser Back button returns to the previous view. Use the search box to search across all 47 topics. Clearing a search restores the selected module. Without JavaScript, the module cards jump to a static index with all the articles.

| Subject | Bookmark fragment | Topics |
| --- | --- | ---: |
| Design innovations | #module-ideas | 9 |
| Aerodynamics | #module-aero | 9 |
| Inside the car | #module-garage | 6 |
| Driving physics | #module-dynamics | 3 |
| Race operations | #module-race | 4 |
| Power and control | #module-power | 7 |
| Safety and rules | #module-rules | 4 |
| Teams and finance | #module-teams | 5 |

## Reading the graphics

- In the Mercedes DAS diagram the front wing is on the right. The steering wheel moves toward the driver. Teal arrows mark the front tire directions relative to the white reference lines. Normal and Pulled select the endpoints. The detailed view adds a continuous control. Angles are exaggerated and travel is normalized. The illustrated linkage is a teaching aid. For the rule change, see [FIA Technical Regulations, 2021, article 10.4.2](https://api.fia.com/sites/default/files/2021_formula_1_technical_regulations_-_iss_10_-_2021-06-28.pdf#page=65).
- In Race operations the two-second example runs at quarter speed. The four synchronized tracks explain parallel work. Actual crews can finish at different times. The historical comparison below uses time above the quickest listed stop, in seconds.
- The wake and altitude charts reuse the same equations as the numerical controls. The dashed and solid lines distinguish the two wake indices. Differential bars share a zero baseline and a scale of 1,200 rpm. All three examples are illustrative.
- Constructor comparisons aggregate the filtered records. The ranking shows up to six constructors, with alphabetical ordering for ties. Selecting a constructor and clearing the season switches to individual seasons. Use the year menu, pointer or arrow keys. Blank slots are filtered or missing years. A short tick represents a recorded zero. The full table remains available. For single seasons and selections of six or fewer seasons the horizontal chart carries exact values.
- The article source lists and the constructor dataset attribution still apply. Illustrations are original inline vectors. No new tracking, dependencies, external images or hosted computation have been added.

## Regression checks

Build a private site with the validated history CSV and circuit layouts. Add the standings and logo fixtures and point STAGED_FILES at the absolute path of the built site. Run the following in the project directory.

```sh
python -m pytest -q
node --test tests/*.test.cjs tests/season_archive.js
for browser in chromium firefox webkit
do
  TEST_ENGINE="$browser" node tests/engineering_modules.cjs
  TEST_ENGINE="$browser" node tests/knowledge_browser.cjs
done
node tests/wayfinding.cjs
```

The general release test creates its own output tree. Use a separate private snapshot for browser tests to keep the release test from replacing the files under inspection. Feedback is an owner-only staging overlay. No feedback code or reviewer notes belong in a public build.

The independent Engineering Labs schedule, public release decision and Streamlit roadmap are unchanged. Private testing does not establish native iPhone VoiceOver or physical-device zoom coverage.
