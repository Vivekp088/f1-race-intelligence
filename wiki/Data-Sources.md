# Data Sources

[![Behind the pit wall compares three laps and shows Russell gained 1.906 seconds](https://raw.githubusercontent.com/Vivekp088/f1-race-intelligence/main/docs/assets/wiki/wall-view.webp)](https://vivekp088.github.io/f1-race-intelligence/resources.html#pit-wall-story)

### Can I trust the number on screen?

| What you see | Where it comes from | Check before drawing a conclusion |
| --- | --- | --- |
| A recorded lap time | [OpenF1](https://openf1.org/docs/) | Are the driver, lap and session the same? Was it a pit lap? |
| A finishing place | [F1DB](https://github.com/f1db/f1db), adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | Official penalties can change the order after the flag. |
| A moving car | Timing samples and a reference path | The car’s position between measurements is an estimate. |
| An alternative pit call | The project’s strategy simulation | Results depend on assumptions about tires and pit loss. |
| A circuit outline | [Roy Jules and F1DB](https://github.com/f1db/f1-circuits-svg), CC BY 4.0 | Track layouts can change between seasons. |

[[Bahrain Pit Call]] follows six real lap times into one comparison. [See the full credits](https://vivekp088.github.io/f1-race-intelligence/credits.html) for the artists, software and licensing.

## Provider access

The application distinguishes between **historical**, **live**, **experimental**, and **estimated** data.

| Provider | Data | Access |
| --- | --- | --- |
| [FastF1](https://docs.fastf1.dev/) | Session schedules, telemetry, laps, results, positions | Historical third-party Python library |
| [OpenF1](https://openf1.org/docs/) | Timing, sector/lap data, race-control, radio links and weather | Historical API free; recent/live API may require a separate subscription |
| [F1 Race Replay](https://github.com/IAmTomShaw/f1-race-replay) | Historical desktop replay and optional local telemetry | Separate desktop program; browser replay is independently implemented |
| F1 TV | Official viewing service | No video extraction or subscription bypass |
| [FIA](https://www.fia.com/regulations/category/110) | Official rulebook documents and announcements | Public reference links, without republishing PDFs |

## Race replay limitations

Coordinates may be sampled or interpolated. Times and positions should not be interpreted as the FIA's official classification or high-precision GPS. For official decisions and flags, consult race control and FIA records.

## Team radio availability

Not every radio message is published. Missing clips are not reconstructed. Audio is streamed only from a provider-hosted URL when the data source supplies it.

## Keep reference data current

See [[2027 Calendar]] and [[FIA Rulebook]]. The repository keeps a reviewed calendar snapshot and links to the official websites; published data should be compared with those sources when they change.
