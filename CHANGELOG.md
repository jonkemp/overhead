# Changelog

## 1.3.0

### Minor Changes

- 81fe409: Add `isolate(handler, onError)` from `overhead-js/isolate` to report synchronous exceptions and returned promise rejections from selected listeners while allowing delivery to continue.

## 1.2.0

### Minor Changes

- f6e0cd2: Add `createOverhead<Events>()` to `overhead-js/react` to create an isolated provider and hooks that infer payloads from topic names.

## 1.1.0

### Minor Changes

- f42ef1f: Pass `{ signal }` to `subscribe` or `once` to cancel one or more listeners with an `AbortController`. Already aborted signals skip registration.
- b9700ed: Add `bus.once(topic, handler)` for one-time subscriptions. The returned function cancels a pending listener. Each listener removes itself before calling the handler, including when the handler publishes again or throws.
- dd0de60: Declare a topic as `void` to publish it without a payload, for example `bus.publish('logout')`. Subscribers receive `undefined`.

## 1.0.1 — 2026-12-29

### Fixed

- Calling an old unsubscribe function no longer removes a newer subscription that uses the same handler.
- Handlers added during event delivery now wait for the next publish, including a nested publish.
- Removing a subscription or clearing a topic during delivery now skips affected handlers that have yet to run.
