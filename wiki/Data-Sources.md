# Data Sources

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
