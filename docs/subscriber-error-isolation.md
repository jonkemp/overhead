# Subscriber error isolation for v1.3.0

**Investigation only.** Overhead 1.2.0 has no built-in isolation API. Both designs below were tested in temporary copies of `c81486e`. Neither is included in the published package.

## Decision

Prefer an opt-in `isolate(handler, onError)` helper on a separate `overhead-js/isolate` entry point if we ship this feature. Keep direct subscriptions fail-fast. A caller should be able to isolate optional listeners without changing failure behavior for every subscriber on the bus.

[Recalculator](https://github.com/jonkemp/recalculator/blob/7f65327634284d2df531dbf471e92f9f5b6fbac2/src/calculator/events.ts) protects saved-calculation listeners individually. Its focus command shares the bus. Moving isolation to the whole bus would also change how focus failures propagate. This application alone can keep its local wrapper. The case for a library helper is strongest if other applications also need this policy.

## Behavior to preserve

- Call listeners immediately in registration order. Return from `publish` without waiting for promises. Preserve cleanup, cancellation, and removal of a one-time registration before it runs.
- A direct synchronous throw still stops delivery. An isolated synchronous throw invokes the reporter immediately and allows delivery to continue. A rejected promise reports later. Handle returned promises only. Work started without returning a promise remains the subscriber's responsibility.
- A failing reporter must not interrupt dispatch or recursively report itself. Both prototypes log reporter failures through `console.error`. Decide whether that fallback is acceptable before publishing. Avoid logging payloads automatically.
- A rejected promise may settle after unsubscription. Cleanup prevents future delivery and cannot cancel work already started.

## Two designs

**A. Bus option.** `createPubSub<Events>({ onError(error, context) { … } })` receives a discriminated topic and payload. An injected bus gives React the same policy. The prototype forwards the handler return through both `once` and React's subscription adapter. The current adapters discard it, so a catch in `publish` alone misses those rejections. A separate factory option was unnecessary for this test.

**B. Listener helper.** Proposed usage for a typed bus with a `saved` topic:

```ts
import { isolate } from 'overhead-js/isolate';

const listener = isolate<string>(
  (id) => indexDocument(id),
  (error, id) => reportIndexFailure(error, id),
);
const off = bus.subscribe('saved', listener);
```

The helper receives the payload. Capture the topic in the reporter if needed. It catches failures before they reach the core or React adapter. Reuse the same wrapped function for duplicate registration semantics. Two calls to `isolate` produce distinct handlers. Each invocation of a protected synchronous handler that returns `void` avoids scheduling promise work.

## Measurements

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

## Validation and remaining work

A passed 35 Overhead tests and B passed 33, both at 100% measured coverage. Both passed the 50 Recalculator tests and production builds using the locally built modules. No production subscribers were added. Recalculator's saved-event listeners are exercised by tests.

Packed ESM and CommonJS consumers loaded the helper and reported rejected promises. The packed TypeScript fixture also checked payload types.

Before release, establish its own size budget, settle the reporter fallback, and check demand beyond this one integration. No changes to the existing size limits or publishing workflow are needed for this investigation.
