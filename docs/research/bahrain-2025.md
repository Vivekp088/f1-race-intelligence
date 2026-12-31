# Bahrain Grand Prix 2025 lap times · Oscar Piastri vs George Russell

**Piastri gained 15.023 seconds on Russell over laps 36–57.** Nearly three quarters of that gain came in the final 11 laps. From lap 51 to the flag, Piastri was more than a second faster on every lap.

[Compare the laps in F1 Race Intelligence](https://vivekp088.github.io/f1-race-intelligence/research/?study=bahrain) · [Read the race analysis](https://vivekp088.github.io/f1-race-intelligence/research/notes/bahrain/) · [Download the chart](https://vivekp088.github.io/f1-race-intelligence/research/notes/bahrain.png)

## When did the gap grow?

| Laps | Time Piastri gained | Mean gain per lap |
| --- | ---: | ---: |
| 36–46 | 3.898 s | 0.354 s |
| 47–57 | 11.125 s | 1.011 s |
| 36–57 | 15.023 s | 0.683 s |

The comparison starts at the beginning of lap 36. The finishing margin also includes the gap the drivers carried into that lap.

On [lap 42](https://vivekp088.github.io/f1-race-intelligence/research/?study=bahrain&bahrainLap=42&bahrainMode=official), Piastri took 96.249 seconds and Russell took 96.280. On [lap 56](https://vivekp088.github.io/f1-race-intelligence/research/?study=bahrain&bahrainLap=56&bahrainMode=official), Piastri took 96.243 seconds and Russell took 97.844. Piastri’s two laps were only six milliseconds apart. Russell’s second lap was 1.564 seconds slower. The times alone cannot explain why.

## Which sector times were recorded?

The lap totals come from [OpenF1](https://openf1.org/docs/) session 10014, cars 81 and 63. None of the totals above depend on estimated sectors. In the [interactive study](https://vivekp088.github.io/f1-race-intelligence/research/?study=bahrain&bahrainLap=38&bahrainMode=estimates), choose **Recorded times only** to hide the estimates.

| Laps | Evidence for Russell’s sectors | How to interpret the values |
| --- | --- | --- |
| 36–37 | Recorded splits for both drivers | Compare sectors directly. |
| 38–44 | Position samples and speed | Crossing times are interpolated and scaled to the measured lap. |
| 45 | First crossing only | The remaining two sectors use historical proportions. |
| 46–57 | Recorded lap total only | A proportional model cannot identify the corner where time was lost. |

The [estimation script](../../scripts/bahrain_estimates.py) uses 28 earlier laps for calibration. On the two held-out laps, the mean absolute error per sector was 56 ms with full traces, 51 ms with simulated partial coverage and 168.3 ms with the proportional model. Six sector comparisons per method are too few to rank the methods reliably or promise similar accuracy later in the race.

## Reproduce the comparison with Python

From the repository root, run this code with Python 3. It reads the [saved timing rows](../../site/research/lab.js) in milliseconds and uses only the drivers’ lap totals.

```python
import json
from pathlib import Path

source = Path("site/research/lab.js").read_text(encoding="utf-8")
rows = json.loads(source.split("const bahrainRows = ", 1)[1].split(";", 1)[0])
gain = {row[0]: row[5] - row[1] for row in rows}
assert sorted(gain) == list(range(36, 58))
for start, end in [(36, 46), (47, 57), (36, 57)]:
    seconds = sum(gain[lap] for lap in range(start, end + 1)) / 1000
    print(f"Laps {start}–{end}  {seconds:.3f} s  {seconds / (end - start + 1):.3f} s/lap")
```

[Timing checks](../../tests/test_race_studies.py) · [Bahrain tyre data](../learning.md#checking-the-bahrain-tire-study) · [Sources and licenses](../legal/THIRD_PARTY_NOTICES.md) · [More race studies](https://vivekp088.github.io/f1-race-intelligence/research/notes/)
