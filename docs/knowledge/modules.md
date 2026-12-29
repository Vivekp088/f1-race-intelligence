# Engineering guide

29 December 2026 · Engineering lessons and worked examples

The homepage discovery card, Learn menu, Garage menu and F1 Explained all link to the same guide. The homepage keeps its existing hero and upcoming race. The private review banner has been removed. No extra top-level menu is needed.

## How to explore

Open the engineering guide and choose a subject. Selecting a card filters the list to that module. The browser Back button returns to the previous view. Search 40 lessons covering all 47 examples. Historical addresses open the appropriate case within the shared lesson. Clearing a search restores the selected module. Without JavaScript, the module cards jump to a static index with all the articles.

| Subject | Bookmark fragment | Lessons |
| --- | --- | ---: |
| Design innovations | #module-ideas | 6 |
| Aerodynamics | #module-aero | 6 |
| Inside the car | #module-garage | 6 |
| Driving physics | #module-dynamics | 3 |
| Race operations | #module-race | 4 |
| Power and control | #module-power | 6 |
| Safety and rules | #module-rules | 4 |
| Teams and finance | #module-teams | 5 |

## What changed

The guide uses Learn’s page gutters. On wide displays, an illustration, worked solution and related reading can share a row. Narrow displays stack those sections. No reader setting or stored preference is required.

Five groups now share the same worked problem, method comparison, applicable rules and evidence across their cases. The selectors are normal links and work with scripting disabled.

| Shared lesson | Cases |
| --- | --- |
| Active wings | 2026 rules, Ferrari SF-26, Red Bull RB22 |
| Wing flex and mini-DRS | Front-wing load test and McLaren rear slot |
| Blown diffusers | Flow principle, Renault RE40 and Red Bull RB6/RB7 |
| Exhaust vanes and winglets | Ferrari SF-26 and the monkey seat |
| Launch and traction control | Clutch engagement and control of driven-wheel slip |

A different measurement, control input or question generally merits a separate lesson. Topics about oil consumption and metered fuel, for example, retain separate evidence and limitations. All five Teams and finance pages also retain their own tools and data.

## Reading the graphics

- The F-duct uses two selectable vent states. Follow the signal from the nose inlet and the separate feed from the airbox. The open position shows the bypass and the covered position sends the jet to the flap. The pressure switch is a schematic based on the [Motorsport technical account](https://www.motorsport.com/f1/news/banned-technical-analysis-f-duct/4782715/) and [Racecar Engineering’s explanation of stall](https://www.racecar-engineering.com/tech-explained/f-ducts-how-do-they-work-f1-2010-formula-one-technology/). The 120 N in the exercise is an assumption.
- The two wing deflection views use exaggerated displacement to show direction. The slider represents relative load. The front profile bends down, while the rear illustration shows the gap at the ends opening up.

- In the Mercedes DAS diagram the front wing is on the right. The steering wheel moves toward the driver. Teal arrows mark the front tire directions relative to the white reference lines. Normal and Pulled select the endpoints. The detailed view adds a continuous control. Angles are exaggerated and travel is normalized. The illustrated linkage is a teaching aid. For the rule change, see [FIA Technical Regulations, 2021, article 10.4.2](https://api.fia.com/sites/default/files/2021_formula_1_technical_regulations_-_iss_10_-_2021-06-28.pdf#page=65).
- In Race operations the two-second example runs at quarter speed. The four synchronized tracks explain parallel work. Actual crews can finish at different times. The historical comparison below uses time above the quickest listed stop, in seconds.
- The wake and altitude charts reuse the same equations as the numerical controls. The dashed and solid lines distinguish the two wake indices. Differential bars share a zero baseline and a scale of 1,200 rpm. All three examples are illustrative.
- Constructor comparisons aggregate the filtered records. The ranking shows up to six constructors, with alphabetical ordering for ties. Selecting a constructor and clearing the season switches to individual seasons. Use the year menu, pointer or arrow keys. Blank slots are filtered or missing years. A short tick represents a recorded zero. The full table remains available. For single seasons and selections of six or fewer seasons the horizontal chart carries exact values.
- The article source lists and constructor dataset attribution still apply. The SVG illustrations are original. Worked exercises identify their own assumptions and explain what the result can establish.

## Photo credits

The site serves local WebP copies, with original framing and reduced dimensions where needed. The photographs retain their individual licenses. The same terms apply to the corresponding WebP versions. Each caption links to the file and license. The F-duct annotation derives from [Mark McArdle’s Canadian GP photograph](https://commons.wikimedia.org/wiki/File:Hamilton_Canadian_GP_2010.jpg).

| WebP asset | Credit and source | License |
| --- | --- | --- |
| mp4-25.webp | [Mark McArdle, annotated by Pitlane02](https://commons.wikimedia.org/wiki/File:Hamilton_Canadian_GP_2010_with_F-duct.JPG) | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) |
| w11.webp | [Eustace Bagge](https://commons.wikimedia.org/wiki/File:Lewis_Hamilton_2020_Tuscan_Grand_Prix_-_race_day.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| p34.webp | [Gillfoto](https://commons.wikimedia.org/wiki/File:Tyrrell_with_P34.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| bt46b.webp | [edvvc](https://commons.wikimedia.org/wiki/File:Brabham_BT46B_Fan_car.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| diffusers.webp | [Ben Sutherland and Gil Abrantes](https://commons.wikimedia.org/wiki/File:F1_2010_%26_2011_rear.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| monza.webp | [Fabio Alessandro Locati](https://commons.wikimedia.org/wiki/File:Fale_F1_Monza_2004_73.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| lotus79.webp | [Irron2irron](https://commons.wikimedia.org/wiki/File:Lotus_79.jpg) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |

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
