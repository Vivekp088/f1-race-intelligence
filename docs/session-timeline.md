# Race weekend timeline

A race weekend is a sequence of sessions. The dashboard lets you move between them and understand how each contributes to the story of a Grand Prix.

![Five-stage race timeline](assets/session-timeline.svg)

```mermaid
flowchart LR
    A[Practice<br/>Learn pace] --> B[Qualifying<br/>Set grid]
    B --> C{Sprint weekend?}
    C -->|Yes| D[Sprint sessions<br/>Short-format racing]
    C -->|No| E[Grand Prix<br/>Strategy and race pace]
    D --> E
    E --> F[Replay and analysis<br/>Explain what happened]
```

This is a conceptual flow, not a single fixed official event schedule: sprint formats and session order vary. A driver may also retire, miss a session, or have incomplete telemetry.

## Follow the story of a race

1. **Before the start:** Look at practice pace and qualifying speed traces.
2. **At lights out:** Use the replay and timing tower to view the order and selected positions.
3. **During a stint:** Compare lap times, tyre ages and weather changes.
4. **At an incident:** Read race-control notices and check the replay clock.
5. **At the finish:** Review final positions and clean-lap distributions.
6. **Afterward:** Compare drivers' best laps and listen to released radio clips.

## Replaying time safely

The browser controls use recorded samples. Skipping from one point to another can look jumpy because telemetry has finite resolution. Some provider timestamps differ from broadcast clocks, so the replay is **not** guaranteed to line up exactly with a streamed race video.
