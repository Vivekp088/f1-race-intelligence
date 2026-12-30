# Bahrain 2025 · Did the early stop work?

[![The Bahrain circuit and recorded lap times for Russell and Piastri](https://raw.githubusercontent.com/Vivekp088/f1-race-intelligence/main/docs/assets/wiki/race-view.webp)](https://vivekp088.github.io/f1-race-intelligence/replay.html?session=10014&mode=ghost&drivers=RUS,PIA&lap=13&to=15)

**Try it before you read the answer.** [Open laps 13–15](https://vivekp088.github.io/f1-race-intelligence/replay.html?session=10014&mode=ghost&drivers=RUS,PIA&lap=13&to=15). Follow George Russell (RUS) and Oscar Piastri (PIA). Pause after lap 14. Which car looks quicker?

## Read the timing sheet

Both drivers had to slow down for the pit lane. Russell stopped first. Comparing a lap with a stop against a lap without one gives the driver still on track a head start.

| Driver | Lap 13 | Lap 14 | Lap 15 | Total |
| --- | ---: | ---: | ---: | ---: |
| George Russell | 101.867 | 117.315 | 97.828 | **317.010 s** |
| Oscar Piastri | 98.763 | 101.297 | 118.856 | **318.916 s** |

All times are in seconds. Look for the longest lap in each row. The slow laps fall in different columns.

<details>
<summary><strong>Who gained time, and did they pass?</strong></summary>

Russell gained **1.906 seconds**. Subtract his total from Piastri’s. That tells you how the gap changed across the three laps.

To know whether Russell moved ahead, check the gap at the start. If he had been three seconds behind, this gain would still leave him 1.094 seconds behind. That starting gap is an example. Use the replay to check the running order.

</details>

## Change one decision

[Open the strategy tool](https://vivekp088.github.io/f1-race-intelligence/studio.html?session=10014&view=strategy&lap=14&drivers=RUS,PIA). Move one stop by a lap and leave the other settings alone. Does your choice still work if a Safety Car slows the field?

The timing sheet records what happened. The strategy tool estimates what might have happened under its assumptions. Traffic and tire warm-up can change the outcome on track.

## Trace the evidence

[OpenF1 lap data](https://openf1.org/docs/#laps) · Session 10014 · Cars 63 and 81 · Laps 13–15. The project stores durations in milliseconds and divides by 1,000 for display.

[Read the strategy guide](https://vivekp088.github.io/f1-race-intelligence/learn/strategy/) · [[Race Studio]] · [[Data Sources]] · [[Home]]
