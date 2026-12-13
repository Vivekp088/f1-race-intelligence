# Frequently asked questions

### Is this an official Formula 1 app?

No. It is an independent community project built using available data providers. F1, F1 TV, FIA and team marks belong to their owners.

### Do I need an F1 TV subscription?

Not for free historical FastF1 and OpenF1 features. OpenF1's real-time API has separate subscription requirements. The optional direct F1 account timing feature is experimental and depends on your account's authorized access.

### Can I watch race video inside the dashboard?

The dashboard opens the official player but does not embed, download, decrypt, proxy or rebroadcast paid video. Picture-in-Picture support comes from your browser/player.

### Why are some team radio clips missing?

Only selected radio messages are published. Events and drivers can have no available clips; the app cannot retrieve private radio traffic.

### Is a radio transcript official?

No. The optional transcript is generated locally by speech recognition and may contain mistakes. Verify important wording against the released recording.

### Are the replay car positions exact?

No. They are reconstructed from sampled data and may have missing or interpolated moments. The track animation is educational and should not be treated as an authoritative GPS track.

### Why doesn't live data update continuously?

The OpenF1 dashboard polls a provider API at a bounded interval. Update frequency, provider latency, browser refresh timing and account entitlements all affect freshness.

### Are login details saved?

The app is designed to use temporary session state for interactive authentication. Avoid sharing screenshots with tokens or placing secrets into tracked project files. The safest development setup is a local machine with a git-ignored credentials file if required.

### Can I contribute without knowing Formula 1 data deeply?

Yes. Writing a clearer guide, improving accessibility, fixing a formatting issue or adding an offline unit test are valuable contributions. See [Contributing](../.github/CONTRIBUTING.md).
