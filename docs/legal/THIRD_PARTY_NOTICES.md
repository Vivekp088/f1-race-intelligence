# Third-party data and notices

The MIT license applies only to the code and documentation in this repository unless explicitly stated otherwise. It **does not grant rights** to third-party libraries, Formula 1 video, audio, data, graphics, or trademarks.

## Race data and visuals

[Website credits](https://vivekp088.github.io/f1-race-intelligence/credits.html) explain the coverage of each feed. The [Research Notes](https://vivekp088.github.io/f1-race-intelligence/research/notes/) document the assumptions used in each analysis. A replay interpolates between samples. A strategy scenario models a possible outcome.

| Source | Purpose | Terms |
| --- | --- | --- |
| [F1DB contributors, v2026.23.0](https://github.com/f1db/f1db/releases/tag/v2026.23.0) | Selected classifications, grids and historical records reorganized for the race catalogue and browser views | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [TracingInsights 2025 archive](https://github.com/TracingInsights-Archive/2025/tree/f7a5324cae589ecdbfbf15a114b784dec180b1f6) | Selected fields for the Bahrain tyre study, matched to OpenF1 lap data. See [processing notes](../learning.md#checking-the-bahrain-tire-study). | [Bundled Apache 2.0 notice](../../site/assets/evolution/tracing-LICENSE.txt) |
| [LibreCorsa asset credits](https://github.com/librecorsa/librecorsa/blob/main/CREDITS.md) | MCL39 by shunqi, adapted by LibreCorsa, with steering wheel by DeX. See [conversion and teaching illustrations](../atlas.md). | [CC BY 4.0 and detailed notices](../../site/assets/evolution/LICENSES.txt) |
| [SportsDataverse archive references](../../site/standings/team-logos.js) | Historical Formula1.com team artwork. The [build script](../../scripts/normalize_f1_logos.py) removes uniform backgrounds where possible. | Original rights remain with the respective owners. The standings attribution panel links to originals. |
| [Circuit silhouettes](https://github.com/f1db/f1-circuits-svg) | 24 static Grand Prix track references, recolored from minimal SVG layouts | **CC BY 4.0**, © 2024–2026 ROY Jules, https://creativecommons.org/licenses/by/4.0/ |
| [FastF1](https://github.com/theOehrly/Fast-F1) | Historical F1 data access and telemetry | See upstream repository license and documentation |
| [OpenF1](https://github.com/br-g/openf1) | Historical and optional authorized live data | See [OpenF1](https://openf1.org/) terms and API documentation |

## Software and optional tools

| Project | Purpose | Terms |
| --- | --- | --- |
| [F1 Race Replay](https://github.com/IAmTomShaw/f1-race-replay) | Optional separately installed desktop replay | See upstream repository license |
| [Streamlit](https://streamlit.io/) | Browser dashboard | See upstream package license |
| [Plotly](https://plotly.com/python/) | Charts | See upstream package license |
| [whisper.cpp](https://github.com/ggml-org/whisper.cpp) | Optional local audio transcription | See upstream license; engine and model not distributed here |

## Circuit-outline attribution

The 24 static circuit illustrations under `site/assets/tracks/` are **adapted from ROY Jules’s** [F1 circuits SVG collection](https://github.com/f1db/f1-circuits-svg) under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). We recolored the original minimal SVG path geometry into a two-stroke style for the website.

The underlying artwork is CC BY 4.0 even though this repository's original source code is licensed under MIT. The upstream catalog identifies layouts through 2026; these serve as 2027 reference graphics and may differ from eventual homologated circuit configurations.

## Design and typography

See [the bundled notices](../../site/assets/evolution/LICENSES.txt) for fonts, interface artwork and model attribution, including the Manrope Project Authors and the SIL Open Font License.

## Branding and media

Formula 1, F1 TV, the FIA, team names, liveries, logos, and recordings may be protected by copyrights and trademarks. This repository is an **unofficial independent analysis application**, not an F1 product. Locally cached official team logos supplied in development archives are **not included in the public source package**. Where artwork is not provided under a compatible license, the UI falls back to team abbreviations and colors.

Never use this repository to bypass provider access controls or rehost copyrighted paid media.
