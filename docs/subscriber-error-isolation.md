# Subscriber error isolation for v1.3.0

## Decision

The v1.3.0 implementation adds [`isolate(handler, onError)`](../src/isolate.ts) through the optional `overhead-js/isolate` entry point. Each subscriber can choose how to handle failures. Direct subscriptions retain the v1.2.0 behavior.

[Recalculator](https://github.com/jonkemp/recalculator/blob/28272dffb02f9f09bf5818afe9ca809fcf87a277/src/calculator/events.ts) protects saved-calculation listeners individually. Its focus command shares the bus. Moving isolation to the whole bus would also change how focus failures propagate. The helper supports this distinction without requiring a second bus.

## Delivery and error handling

- Call listeners immediately in registration order. Return from `publish` without waiting for promises. Preserve cleanup, cancellation, and removal of a one-time registration before it runs.
- A direct synchronous throw still stops delivery. An isolated synchronous throw invokes the reporter immediately and allows delivery to continue. A rejected promise reports later. Handle returned promises only. Work started without returning a promise remains the subscriber's responsibility.
- If the reporter throws or returns a rejected promise, Overhead calls `console.error` once with a diagnostic message and the reporter failure. It does not pass the payload to the console or retry the reporter.
- A rejected promise may settle after unsubscription. Cleanup prevents future delivery and cannot cancel work already started.

## Designs compared

**A. Bus option (prototype only).** `createPubSub<Events>({ onError(error, context) { … } })` receives a discriminated topic and payload. An injected bus gives React the same policy. The prototype forwards the handler return through both `once` and React's subscription adapter. The current adapters discard it, so a catch in `publish` alone misses those rejections. A separate factory option was unnecessary for this test.

**B. Listener helper (implemented).** This example protects an optional index update.

```ts
import { createPubSub } from 'overhead-js';
import { isolate } from 'overhead-js/isolate';

const bus = createPubSub<{ saved: string }>();
declare function indexDocument(id: string): Promise<void>;

const listener = isolate<string>(
  (id) => indexDocument(id),
  (error, id) => console.error('Index update failed for', id, error),
);
const off = bus.subscribe('saved', listener);
```

The helper receives the payload. Capture the topic in the reporter if needed. It catches failures before they reach the core or React adapter. Reuse the same wrapped function for duplicate registration semantics. Two calls to `isolate` produce distinct handlers. Each invocation of a protected synchronous handler that returns `void` avoids scheduling promise work.

## Prototype measurements

Both experiments used Overhead commit `c81486e` as the baseline.

Node 24.24.0, Linux x64. Sizes in bytes use the repository's esbuild and gzip level 9 settings.

| Build          | Current | Bus option | Separate helper |
| -------------- | ------: | ---------: | --------------: |
| Core ESM       |     451 |        598 |             451 |
| React ESM      |     788 |        934 |             788 |
| Core CommonJS  |     731 |        867 |             731 |
| React CommonJS |    1080 |       1219 |            1080 |
| Browser global |     684 |        816 |             684 |
| New helper ESM |       — |          — |             213 |

The bus option exceeded all five existing 5% budgets, even for users leaving isolation off. The helper is a separate module, unavailable in the existing browser global. In Recalculator's actual Vite build, gzipped JS was 56.47 kB with its local wrapper, 56.56 kB with A, and 56.54 kB with B. Standalone compressed file sizes do not add directly to a bundled app.

### Successful delivery cost

Median nanoseconds per publish, including a microtask drain per batch. Each of three runs rotated variants, warmed up for 10 batches, then measured 31 batches of 10,000 deliveries each. Values below are medians of the three run medians. Handlers incremented a counter and returned `void`. These measurements do not predict failure-path latency or browser performance.

| Variant                                 | 1 listener | 10 listeners | 100 listeners |
| --------------------------------------- | ---------: | -----------: | ------------: |
| Current bus                             |        427 |          921 |          6051 |
| A, disabled                             |        428 |          863 |          5362 |
| A, enabled                              |        415 |          869 |          5560 |
| B, selected listeners                   |        421 |          912 |          6205 |
| Simple helper awaiting every call       |        609 |         2324 |         19032 |
| Recalculator-style inline async wrapper |        642 |         2212 |         17660 |

Small differences overlap run-to-run variation. The clearest difference is the cost of awaiting every synchronous return. The simple helper was smaller at 138 gzipped bytes.

## Validation

The bus prototype passed 35 Overhead tests and the helper prototype passed 33. Both passed all 50 Recalculator tests and production builds in isolated copies. Recalculator exercises saved-event listeners in tests. The experiment added no production subscribers.

The implemented helper passed all 34 Overhead tests with 100% measured coverage, including an additional [synchronous reporter failure test](../tests/isolate.test.tsx). The [package checks](../tests/package.sh) verified rejected promises in packed ESM and CommonJS consumers and checked payload types in TypeScript.

The [size checks](../scripts/size.js) retain the five existing budgets. The helper has separate baselines of 285 bytes minified and 213 bytes gzipped for ESM, and 928 bytes minified and 476 bytes gzipped for CommonJS. Each allows 5% growth.

## Adoption

[Recalculator PR #13](https://github.com/jonkemp/recalculator/pull/13) replaced the local async wrapper with the published v1.3.0 helper. The [integration tests](https://github.com/jonkemp/recalculator/blob/28272dffb02f9f09bf5818afe9ca809fcf87a277/tests/events.test.ts) cover saved-entry listeners, including a rejection after unsubscribe. All 51 tests passed on the merged commit. The application uses focus requests directly. Only tests registered saved-entry listeners at this revision.
