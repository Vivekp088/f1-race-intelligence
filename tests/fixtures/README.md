# Synthetic race fixture

[synthetic_race.json](synthetic_race.json) is hand-authored and fictional. It contains no timing archives, real radio clips, or credentials.

- `openf1` maps endpoint names to response rows. Missing intervals and weather measurements are represented by JSON nulls. A row without a timestamp exercises weather filtering. The reserved `example.invalid` URL lets the radio test verify the player renders without fetching media.
- `fastf1` contains lap rows, track status, and small coordinate samples for the replay. Time and lap-time values use seconds and the test converts them to pandas timedeltas. A frame represents two seconds on the session clock.

The tests patch provider calls with these rows and make no live data requests. To extend the fixture, add handwritten records matching the relevant provider fields and cover the behavior that needs protection in a test.
