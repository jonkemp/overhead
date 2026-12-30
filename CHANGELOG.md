# Changelog

## 1.0.1 — 2026-12-29

### Fixed

- Calling an old unsubscribe function no longer removes a newer subscription that uses the same handler.
- Handlers added during event delivery now wait for the next publish, including a nested publish.
- Removing a subscription or clearing a topic during delivery now skips affected handlers that have yet to run.
