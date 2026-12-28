# First review · acceptance evidence

The starting inventory was main at 7e0638a. The staging branch subsequently incorporated the independent Replay correction at 89a2bb4. The draft pull request records the exact tested head and CI runs. Public publication is on hold.

|Check|Local evidence|
|---|---|
|TEL-01|Suzuka 2025 race, lap 24, NOR minus VER is +0.426 s. Sectors +0.394, −0.012 and +0.044 s. Combining the quicker sectors gives 92.279 s. At eight bins per sector, 22 of 24 splits have continuous coverage. Signed totals must agree within 1 ms on archived clocks and 1 ns in floating-point fixtures.|
|TEL-02 and TEL-03|Synthetic brake onset at 2.4 s, speed 45 to 25 m/s over 35 m. A reduction to 4 percent throttle in the fixture precedes braking by 0.6 s over 27 m. Masks and gaps suppress candidates. Exact grid events are checked within 1 ns. In a real trace event resolution is limited to the adjacent samples.|
|TEL-04 and TEL-05|Bahrain 2025, Piastri laps 15–32. Excluding 15, 23 and 32 leaves 15 laps. JS and SciPy theilslopes agree at −0.0121111111 s/lap to 1e−9. This tests implementation agreement. Leave-one-out limits are sensitivity, not confidence bounds. Synthetic 0.07 s/lap adjusted by 2 × 0.02 − (−0.02) yields 0.13 s/lap.|
|DYN-02|300 km/h to rest at 20 m/s² and zero drag gives 173.611111 m. With quadratic drag, compare the midpoint sum against ln((a+k v₀²)/(a+k v₁²))/(2k), k = ρCdA/(2m). Doubling 100 steps reduces error. Require less than 1 mm error on this test case. No claim of real vehicle accuracy.|
|Browser|Six modules, two themes, eight widths from 320 to 2560, keyboard cursor, both downloads, invalid parameter and insufficient coverage paths. Local Chromium with reduced motion and automated axe checks. Physical iPhone, Android and screen-reader checks remain open.|
|Security|No dependency changes. Tracked-file and public-build tests apply. pip-audit against 60 Intel lock entries returned one known issue, [GHSA-rr9w-vmjp-9cg9](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9). No fixed version listed. Retain the ImageMath import guard and recheck before release. The static labs use no Pillow or server-side image processing.|
|Performance|Additional lab JS, ES modules and CSS total approximately 21 KiB gzip. The drawing library loads for trace experiments only. No field timing or hardware performance claim.|
