# Development roadmap

## Implemented in the repository

- FastF1-based browser race replay with play, pause, reset, seek and sample-based speed adjustment
- FastF1 driver speed, throttle, braking and fastest-lap comparisons
- Historical OpenF1 timing snapshot tables and authorized recent-session polling
- Published OpenF1 team radio clips with driver filtering and audio playback
- OpenF1 weather history and race-control message browsing
- FastF1 tyre-stint chart, clean-lap trends and driver pace distribution
- Optional localhost telemetry connection to F1 Race Replay
- Python 3.11 installation workflow, credential hygiene and GitHub Actions checks

## Further enhancements

- Stream precise *server-side* OpenF1 MQTT events with reconnect/backpressure for paid subscribers
- Smooth browser animation with accurate timestamp interpolation and official lap progression
- Race lap deltas and track-corner segmentation for telemetry comparisons
- Race strategy model with uncertainty bands, pit loss estimates and fuel/traffic adjustment
- A separate browser frontend if Streamlit fragment performance becomes limiting
- Integration tests with a versioned and openly redistributable historical test fixture
- Automated browser tests for navigation, chart rendering and audio states

## Quality gates before a public launch

- Verify every page with real provider data for a representative historical race
- Confirm data retention policy, radio playback permissions and provider terms
- Run a credential scanning tool against all Git history before inviting collaborators
- Confirm hosting restrictions and keep API secrets exclusively on the backend
- Check mobile layout and accessibility, and pin dependency versions for deployment
