# Race Studio

**First visit?** Start with [[Bahrain Pit Call]]. It takes three laps to see how the timing tower can fool you.

| If you want to… | Open | Watch for |
| --- | --- | --- |
| Follow one driver | [Director](https://vivekp088.github.io/f1-race-intelligence/studio.html?view=director&session=10006&lap=24) | Changes in the gap at each timing line |
| Compare two cars | [Replay](https://vivekp088.github.io/f1-race-intelligence/replay.html?session=10006&lap=24&drivers=VER,NOR) | Where each driver gets back on the accelerator |
| Try another pit lap | [Strategy](https://vivekp088.github.io/f1-race-intelligence/studio.html?view=strategy&session=10014) | How often the earlier stop helps |

## Playback controls

[Take the director’s seat](https://vivekp088.github.io/f1-race-intelligence/studio.html) · [Try a pit call](https://vivekp088.github.io/f1-race-intelligence/studio.html?view=strategy) · [Fly over Austin](https://vivekp088.github.io/f1-race-intelligence/studio.html?view=map&venue=18)

Pick a race from 2023–26. The director opens on lap three so you can see the field spread out. **Start** takes you back to the first recorded crossing. Choose a driver in the tower, then switch to Follow. **Space** toggles playback, **←** and **→** move ten seconds and **1–4** select cameras when focus is outside the controls. Press **Ctrl K** or **⌘ K** to jump to a tool or race.

## Try a five-minute investigation

1. In the lap heatmap, find a cell marked **P**. Read the tyre color below it and check the next stint.
2. Select the cell to open the director at that driver's lap start. Choose Split view, then pick a race-control message to review the timing.
3. In Strategy, put your driver in one lap earlier than the rival. Move the safety car to the rival's stop and compare the two distributions.
4. Copy a link with **Share**. A director link includes the clock, focus driver and camera. A strategy link carries the inputs. Personal notes stay local.

## Reading the evidence

| View | What to look for |
| --- | --- |
| Director | Archived lap and sector times drive the clock. The tower orders cars by modeled progress. Intervals use the last shared timing line. The display can differ from classification after penalties, retirements and missing data. |
| Circuit 3D | Choose from 28 reference laps. Orbit, follow the car, watch from trackside or switch to a top-down view. WebGL falls back to the numbered guide. |
| Lap heatmap | Color ranks comparable times within one lap. Crossing order counts recorded crossings. A flag applies to the lap, even if the driver passed elsewhere. CSV includes times, sectors, order, tyres and flag types. |
| Driver DNA | Compare median pace and median absolute deviation with a teammate. In and out laps and intervals of five minutes or more are excluded. Season bars follow finish positions. Brake-on sample share is available for the five recorded Yas Marina 2026 lap 24 traces. |
| Championship | Replay published driver or constructor points from 2016–26. Remove recorded Sprint points to date or swap two drivers’ Grand Prix points in the selected round. Ties keep published order. |
| World tour | [Choose a season](https://vivekp088.github.io/f1-race-intelligence/studio.html?view=globe) from 2023 to 2027. Distances join consecutive circuits along great circles. Local clocks and sunlight reflect the present. Archived weather is near race start. Future stops show current conditions when available. |
| Race detective | Use offsets and lap times to solve a close crossing. Replay the evidence before trying another race. |
| My passport | Save races, record visits and picks, or export your notes. Import only your own files. Browser storage can be cleared. |

## What the models assume

The director uses OpenF1 timing, supplementary opening laps and a reference lap speed profile between sector lines. Cars follow the main line on pit laps. Missing timing stays blank. Safety-car and flag messages are timestamped observations. The director shows the latest message, which may concern a single track sector. For car telemetry use [single-lap replay](https://vivekp088.github.io/f1-race-intelligence/replay.html). For a custom lap window use [Ghost race](https://vivekp088.github.io/f1-race-intelligence/replay.html?mode=ghost).

**Fly into Circuit 3D** opens the selected track. The car follows a recorded reference lap at 1× by default. Pause or scrub to compare throttle, braking, speed and sector splits. Select **Choose a race lap** to load another driver's timed lap from OpenF1. If a lap is incomplete or the provider is unavailable, the current replay stays in place. Shared views open the saved reference.

The 3D model uses simplified OpenStreetMap surroundings aligned with a reference line. Elevation, pit height, grandstands, car and lighting are illustrative. For additional laps, distance comes from integrating speed between recorded sector crossings. Cars follow the reference line even on pit entry. This is historical playback. [Map sources and licenses](https://vivekp088.github.io/f1-race-intelligence/assets/scenery-license.txt)

Strategy runs 500 reproducible trials. Each driver starts on mediums at their recorded median pace. The selected pit lap determines the age of each stint. Wear varies by ±25% per stint. Each lap adds up to ±0.6 seconds of independent variation. A stop on the specified safety car lap costs 55% of a green stop. The model excludes traffic, field bunching, fuel burn and retirements. Treat the results as a sensitivity check.

The browser can reuse previously cached studio files during a connection loss. Visit the studio and your chosen race online first. A browser can evict cached files.

## Sources

- [F1DB](https://github.com/f1db/f1db) v2026.23.0, CC BY 4.0. Standings and race results were condensed into round tables.
- [OpenF1](https://openf1.org/) historical timing, race control and weather. The saved log retains flags, safety car notices and selected operational messages.
- [Circuit sources and layout processing](https://github.com/Vivekp088/f1-race-intelligence/blob/main/docs/circuit-passports.md) and [season archive](https://github.com/Vivekp088/f1-race-intelligence/blob/main/docs/season-browser.md).
- Three.js r180, D3 geographic projections and Natural Earth land outlines. See the license files in [site assets](https://github.com/Vivekp088/f1-race-intelligence/tree/main/site/assets).
