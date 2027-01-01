# overhead

[![npm version](https://img.shields.io/npm/v/overhead-js)](https://www.npmjs.com/package/overhead-js)
[![CI and release status on main](https://img.shields.io/github/actions/workflow/status/jonkemp/overhead/release.yml?branch=main&label=CI%20%2B%20release)](https://github.com/jonkemp/overhead/actions/workflows/release.yml?query=branch%3Amain)
[![Core ESM gzip baseline for v1.1.0: 451 bytes](https://img.shields.io/badge/core%20gzip%20%28v1.1.0%29-451%20B-blue)](https://github.com/jonkemp/overhead#performance)
[![Required coverage: 100%](https://img.shields.io/badge/coverage%20required-100%25-brightgreen)](https://github.com/jonkemp/overhead/blob/main/vitest.config.ts)

A lightweight, typed event bus for decoupled application logic and cross-component communication, with optional React bindings.

Import the core from `overhead-js`. React apps can also import hooks and a provider from `overhead-js/react`.

[Live playground](https://jonkemp.github.io/overhead/#playground) · [Quick start](#quick-start) · [React quick start](#cross-component-commands) · [Examples](#runnable-examples) · [Core API](#core-api) · [React API](#react-api) · [Upgrading](#upgrading-from-10x-to-110)

## When to use Overhead

Use Overhead for a command or event that a mounted listener can handle now. A history row can request input focus without holding the input’s DOM ref. An editor can announce a save without importing its revision history or word count plugins.

| What needs to happen?                                                                   | Start with                                   |
| --------------------------------------------------------------------------------------- | -------------------------------------------- |
| A parent tells one child what to render, or a child calls one known owner               | Props and callbacks                          |
| The screen needs the current expression or history, even after a component mounts later | React state or a reducer                     |
| Many descendants need the same value or service                                         | React Context                                |
| Independent controls need to request focus, or several extensions react to a save       | Overhead                                     |
| A caller must wait for validation, persistence or a result                              | A direct function call or an awaited promise |

A shared ref is often enough for two siblings. Reach for events when adding a control would otherwise require forwarding a callback through components that never use it. Overhead does not replay events. Keep any value a late subscriber needs in state.

### When a callback is enough

Suppose opening a portfolio modal should collapse a mobile menu. In a [vanilla TypeScript Agency site](https://github.com/jonkemp/startbootstrap-agency/tree/e03dae2bf90b3d041b50a5b31946cf6f051a47fe/src), the page initializes both controllers. It can pass the navbar’s collapse function to the modal as an optional callback. Neither controller needs to import the other.

We tested three prototypes with the same modal focus fix. All three collapsed the menu when a URL fragment opened a modal. Compared with the focus fix alone, the callback added 21 gzipped bytes to the production JavaScript, a scoped `CustomEvent` added 55, and Overhead v1.3.0 added 322. These figures apply to this build. The callback was the simplest choice for one known recipient.

Consider an event bus when independent modules need to subscribe without changing the startup code for each new listener. A native `EventTarget` supports multiple listeners. Overhead adds a typed topic and payload contract. In this comparison, TypeScript caught a misspelled Overhead topic but accepted the same typo in a plain `CustomEvent` name.

## Install

```bash
npm install overhead-js
```

## Quick start

Using React? Start with [cross-component commands](#cross-component-commands) and `createOverhead`.

Create one bus and share it between publishers and subscribers. This example uses TypeScript and ES modules.

```ts
import { createPubSub } from 'overhead-js';

type Events = {
  scoreUpdated: { home: number; away: number };
};

const bus = createPubSub<Events>();

const unsubscribe = bus.subscribe('scoreUpdated', (payload) => {
  console.log(payload.home, payload.away);
});

bus.publish('scoreUpdated', { home: 1, away: 0 });
unsubscribe();
```

For CommonJS, use `require` instead of the import above.

```js
const { createPubSub } = require('overhead-js');
const bus = createPubSub();
bus.subscribe('message', console.log);
bus.publish('message', 'Hello');
```

### Share a bus across modules

Create a shared event bus in a module that publishers and subscribers can import:

```ts
// events.ts
import { createPubSub } from 'overhead-js';

type Events = {
  userLoggedIn: { userId: string };
  notification: { message: string };
};

export const bus = createPubSub<Events>();
```

Subscribe to an event:

```ts
import { bus } from './events';

const unsubscribe = bus.subscribe('userLoggedIn', ({ userId }) => {
  console.log(`User ${userId} logged in`);
});

// Call unsubscribe() when this listener is no longer needed.
```

Publish an event from another module:

```ts
import { bus } from './events';

bus.publish('userLoggedIn', { userId: '123' });
```

## Cross-component commands

For new React code, start with `createOverhead<Events>()` from `overhead-js/react`. Define it once outside your components. The topic determines the payload type for every publisher and subscriber.

```tsx
import { useRef } from 'react';
import { createOverhead } from 'overhead-js/react';

const Calculator = createOverhead<{ 'input:focus': void }>();

function ExpressionField() {
  const input = useRef<HTMLInputElement>(null);
  Calculator.useSubscription('input:focus', () => input.current?.focus());
  return <input ref={input} aria-label="Expression" />;
}

function FocusButton() {
  const focus = Calculator.usePublish('input:focus');
  return <button onClick={() => focus()}>Focus expression</button>;
}

export function App() {
  return (
    <Calculator.Provider>
      <ExpressionField />
      <FocusButton />
    </Calculator.Provider>
  );
}
```

The input owns its ref. Another component under the same provider can publish `input:focus` without changing the input or its parents. Each provider creates a separate bus by default. The hook subscribes after mount and cleans up on unmount. If the input is absent when the command fires, the request is lost.

### How Recalculator uses it

[Recalculator’s history list](https://github.com/jonkemp/recalculator/blob/28272dffb02f9f09bf5818afe9ca809fcf87a277/src/components/EntryList.tsx) edits the expression through a callback, then requests focus. A successful submission also requests focus. The [form](https://github.com/jonkemp/recalculator/blob/28272dffb02f9f09bf5818afe9ca809fcf87a277/src/components/EntryForm.tsx) handles both requests. A reducer owns the expression and history.

The [event module](https://github.com/jonkemp/recalculator/blob/28272dffb02f9f09bf5818afe9ca809fcf87a277/src/calculator/events.ts) gives the React provider and non-component code access to the same bus through `<Calculator.Provider bus={bus}>`. Context distributes the bus instance. Publishing on a stable bus leaves the Context value unchanged. A listener that sets React state can still cause a render.

## Runnable examples

[Try the React plugin playground](https://jonkemp.github.io/overhead/#plugins) to save and restore drafts in your browser.

From the root of a [repository checkout](https://github.com/jonkemp/overhead), use Node 24 and run:

```bash
npm ci
npm run examples
```

Open any of these local HTML files directly in your browser. Each example
runs independently without a server or network access. The links below
open the source code.

| Example                                                                                       | Local file                       | Try it                                                                                                        |
| --------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| [Vanilla JS message relay](https://github.com/jonkemp/overhead/tree/main/examples/vanilla)    | `examples/vanilla/index.html`    | Pause the listener and send a message. Resume to see that missed events are not replayed.                     |
| [TypeScript match tracker](https://github.com/jonkemp/overhead/tree/main/examples/typescript) | `examples/typescript/index.html` | Score for both teams. Compare the typed goal events with the one-time opening goal and payload-free reset.    |
| [React notification center](https://github.com/jonkemp/overhead/tree/main/examples/react)     | `examples/react/index.html`      | Mute notifications and save a draft. The counter still updates while the notification component is unmounted. |
| [React editor plugins](https://github.com/jonkemp/overhead/tree/main/examples/plugins)        | `examples/plugins/index.html`    | Turn off word count, save a revision and restore an earlier draft from history.                               |

The examples import the local package through its public entry points.
After editing the source, rerun `npm run examples` and refresh the page.

## Core API

### `createPubSub<Events>(): PubSub<Events>`

Creates an independent bus. Each string key in `Events` names a topic and
its value type defines the payload. Without a type argument, the default
`EventMap` accepts string topics and gives handlers an `unknown` payload.
Types are checked at compile time. The bus does not validate data at runtime.

| Method                                | Returns       | Behavior                                                              |
| ------------------------------------- | ------------- | --------------------------------------------------------------------- |
| `subscribe(topic, handler, options?)` | `Unsubscribe` | Call the handler for each delivery until removed.                     |
| `once(topic, handler, options?)`      | `Unsubscribe` | Remove the registration before its first invocation.                  |
| `publish(topic, payload)`             | `void`        | Deliver the payload synchronously to current listeners.               |
| `publish(topic)`                      | `void`        | Notify listeners on a payload-free topic.                             |
| `size(topic?)`                        | `number`      | Count active registrations on one topic or across the bus.            |
| `clear(topic?)`                       | `void`        | Remove listeners from one topic or, with no argument, the entire bus. |

A handler has type `EventHandler<Payload>`, a function that takes the
topic's payload and returns `void`. The optional `SubscriptionOptions`
object accepts `{ signal?: AbortSignal }`. Both subscription methods return
an `Unsubscribe` function of type `() => void`. Calling it more than once
is safe, even after registering the same handler again.

```ts
import { createPubSub } from 'overhead-js';

const bus = createPubSub<{ progress: number; done: void }>();
bus.subscribe('progress', (percent) => console.log(percent));
bus.once('done', () => bus.clear('progress'));

console.log(bus.size('progress')); // 1
console.log(bus.size()); // 2
bus.publish('done');
console.log(bus.size()); // 0
```

### Events without a payload

Declare a topic as `void` when the event itself is enough information.

```ts
import { createPubSub } from 'overhead-js';

type Events = { logout: void; message: string };
const bus = createPubSub<Events>();

bus.once('logout', () => console.log('Signed out'));
bus.publish('logout');
bus.publish('message', 'Welcome back');
```

Omitting the payload delivers `undefined` to listeners. An explicit
`bus.publish('logout', undefined)` still works. TypeScript requires a string
for `message`. In a React component under `OverheadProvider`, use
`const logout = usePublish<Events, 'logout'>('logout')` and call `logout()`.

### One-time subscriptions

Use `once` to handle the next event on a topic. The listener removes itself
before calling your handler, so a nested publish or a thrown error cannot
cause it to run again.

```ts
import { createPubSub } from 'overhead-js';

const bus = createPubSub<{ ready: string }>();
const cancel = bus.once('ready', (name) => console.log(name));

bus.publish('ready', 'first'); // Logs "first"
bus.publish('ready', 'second'); // No output
```

Call `cancel()` before delivery to stop listening. Each `once` call creates
an independent registration, even for the same handler. Pending registrations
count toward `size()` and can be removed with `clear()`.

### Cancel subscriptions together

Pass an `AbortSignal` to `subscribe` or `once` to tie several listeners to the
same lifetime. The optional third argument has the exported type `SubscriptionOptions`.

```ts
import { createPubSub } from 'overhead-js';

const bus = createPubSub<{ message: string; ready: boolean }>();
const controller = new AbortController();
const { signal } = controller;

bus.subscribe('message', (text) => console.log(text), { signal });
bus.once('ready', (ready) => console.log(ready), { signal });

// When the view closes, cancel both pending listeners.
controller.abort();
```

An already aborted signal skips registration and returns a harmless cleanup
function. You can still unsubscribe manually. Manual cleanup, one-time delivery,
and `clear()` detach the corresponding abort listeners.

Repeated `subscribe` calls with the same topic and handler share one registration
and keep its original signal. Either cleanup function removes it. Each `once` call can use a separate signal.

## Delivery and errors

`publish` calls the currently registered handlers before returning. A listener can read the payload immediately. If a React handler dispatches a state update, the next render and its effects may still be pending.

For example, Recalculator publishes `calculation:saved` after dispatching an accepted entry. Its persistence effect runs later. Read the entry from the event payload. If a caller needs confirmation that a write succeeded, await the write directly.

### Delivery order and errors

- Handlers run synchronously in registration order. A synchronous exception stops delivery and propagates to the publisher. The bus does not await promises returned by async handlers.
- Each publish starts with the current registrations. Listeners added during delivery first become eligible on the next publish, even if it happens inside a handler.
- Removing, aborting, or clearing a registration before its turn skips it. Publishing to a topic with no listeners has no effect.

### Handling a subscriber failure

A returned promise can reject after `publish` returns, so a `try/catch` around `publish` cannot catch that rejection. For independent work, [wrap the individual listener with `isolate`](#isolating-optional-listeners).

## React API

Start with the [typed focus example](#cross-component-commands). The following editor uses a payload and two topics. See [delivery and errors](#delivery-and-errors) for timing and failure behavior.

### `createOverhead<Events>()`

Define a typed React context once at module scope. Import the same factory
result in the editor and its plugins. Each mounted provider creates its own
bus by default. Pass `bus={bus}` to connect an existing typed bus.

```tsx
import { useState } from 'react';
import { createOverhead } from 'overhead-js/react';

export const Editor = createOverhead<{
  'draft:saved': string;
  'draft:restore': string;
}>();

function SaveButton({ text }: { text: string }) {
  const save = Editor.usePublish('draft:saved');
  return <button onClick={() => save(text)}>Save</button>;
}

function WordCount() {
  const [count, setCount] = useState(0);
  Editor.useSubscription('draft:saved', (text) => {
    setCount(text.match(/\S+/g)?.length ?? 0);
  });
  return <span>{count} words</span>;
}

function Workspace() {
  return (
    <Editor.Provider>
      <SaveButton text="First draft" />
      <WordCount />
    </Editor.Provider>
  );
}
```

`Editor.usePubSub()` returns the typed bus. All three hooks require the
nearest matching `Editor.Provider`. A different factory or the standalone
`OverheadProvider` cannot supply this context.

In the [editor example](https://github.com/jonkemp/overhead/tree/main/examples/plugins),
history and word count subscribe independently. History can request a restore
without importing the draft component. Unmounting word count removes its
subscription. When remounted, it waits for the next save because events
are never replayed.

### Standalone hooks

Import the provider and hooks from `overhead-js/react`. All three hooks use
the nearest `OverheadProvider` and throw if called outside a provider.
Use the same event map for the bus and its hooks. TypeScript cannot infer
a hook's event map from the surrounding component tree.

```tsx
import { createPubSub } from 'overhead-js';
import {
  OverheadProvider,
  usePublish,
  useSubscription,
} from 'overhead-js/react';

type Events = {
  toast: { message: string };
};

const toastBus = createPubSub<Events>();

function ToastListener() {
  useSubscription<Events, 'toast'>('toast', (payload) => {
    console.log(payload.message);
  });

  return null;
}

function ToastButton() {
  const publishToast = usePublish<Events, 'toast'>('toast');

  return (
    <button onClick={() => publishToast({ message: 'Saved' })}>
      Publish toast
    </button>
  );
}

export function App() {
  return (
    <OverheadProvider bus={toastBus}>
      <ToastListener />
      <ToastButton />
    </OverheadProvider>
  );
}
```

### `<OverheadProvider bus={bus}>`

Renders its children with access to the supplied `PubSub<Events>`. Omit
`bus` to create an isolated bus for the lifetime of the provider. Pass a
stable instance to share events with code outside React or inspect events
in tests. The exported props type is `OverheadProviderProps<Events>`.

### `usePubSub<Events>(): PubSub<Events>`

Returns the provider's bus. Use it to access methods such as `once` and
`size`. When subscribing in an effect, return the cleanup function so an
unmounted component cannot receive a later event.

```tsx
import { useEffect } from 'react';
import { usePubSub } from 'overhead-js/react';

function FirstToast() {
  const bus = usePubSub<{ toast: { message: string } }>();

  useEffect(() => {
    return bus.once('toast', ({ message }) => console.log(message));
  }, [bus]);

  return null;
}
```

### `usePublish<Events, Topic>(topic)`

Returns a callback that publishes to the selected topic and returns `void`.
Its identity stays stable while the bus and topic stay the same. In
`ToastButton` above, the callback takes `{ message: string }`. For a `void`
topic, call the callback without arguments.

### `useSubscription<Events, Topic>(topic, handler): void`

Subscribes in an effect and calls the latest handler with each payload.
Changing the handler alone keeps the subscription in place. Changing the
topic or bus replaces it. Unmounting removes it. For manual cancellation or
an abort signal, use the bus returned by `usePubSub` inside an effect.

## Isolating optional listeners

### Saved calculations in Recalculator

[Recalculator’s event module](https://github.com/jonkemp/recalculator/blob/28272dffb02f9f09bf5818afe9ca809fcf87a277/src/calculator/events.ts) uses one bus per calculator. The form listens directly for `input:focus`. For `calculation:saved`, the `onSaved` function wraps each listener separately so one failure cannot prevent the next listener or the subsequent focus request from running.

This example shows the subscription side for one calculator.

```ts
import { createPubSub } from 'overhead-js';
import { isolate } from 'overhead-js/isolate';

type Item = { id: number; expression: string; result: number };
const bus = createPubSub<{
  'input:focus': void;
  'calculation:saved': Readonly<Item>;
}>();

function onSaved(listener: (entry: Readonly<Item>) => void) {
  return bus.subscribe(
    'calculation:saved',
    isolate(listener, (error) => {
      console.error('Calculation listener failed', error);
    }),
  );
}
```

[The calculator hook](https://github.com/jonkemp/recalculator/blob/28272dffb02f9f09bf5818afe9ca809fcf87a277/src/calculator/useCalculator.ts) dispatches a valid save, publishes a frozen snapshot, then requests focus. At this revision, [the event tests](https://github.com/jonkemp/recalculator/blob/28272dffb02f9f09bf5818afe9ca809fcf87a277/tests/events.test.ts) are the only callers of `onSaved`. They verify that a pending rejection is reported once after unsubscribe and that later saves still request focus.

The reporter receives the error and original payload immediately for a throw
and asynchronously for a returned promise rejection. Return the promise so
the wrapper can observe it. Publishing stays synchronous. If the reporter
itself throws or rejects, Overhead logs that failure once to `console.error`.

The same wrapper works with `once` and React's `useSubscription`. Reuse the
wrapped function when deduplicating subscriptions. Call the function returned by
`onSaved` to unsubscribe. Pending work can still report errors. Unwrapped listeners retain
their usual behavior. The helper is available through ESM and CommonJS only.

## Browser script

The standalone build exposes the core as `window.Overhead`. Load it before
your application script. The React adapter is available through modules only.

```html
<script src="https://unpkg.com/overhead-js/dist/index.global.js"></script>
<script>
  const bus = window.Overhead.createPubSub();

  const unsubscribe = bus.subscribe('ping', (payload) => {
    console.log('ping payload:', payload);
  });

  bus.publish('ping', { ok: true });
  unsubscribe();
</script>
```

## Compatibility

- The core and React entry points ship ES modules, CommonJS, and TypeScript declarations. Both module builds and the browser script target ES2019.
- The core runs without React. The adapter requires React 18 or later.
- Signal cancellation requires an `AbortSignal` implementation. In environments without one, use the returned cleanup function.
- TypeScript projects need `AbortSignal` declarations from the DOM library or Node types. The package checks compile consumers in strict mode with NodeNext module resolution.

## Upgrading from 1.0.x to 1.1.0

Existing calls to `subscribe(topic, handler)` and `publish(topic, payload)`
continue to work. You can adopt the new features independently.

- Replace a handler that unsubscribes itself with `once` to avoid repeated calls during nested publishes.
- Use one `AbortController` for listeners that share a lifetime. Individual cleanup functions still work.
- Declare notifications as `void` to omit the payload. Passing `undefined` explicitly remains valid.
- If you implement or mock `PubSub<Events>`, add `once`, support the optional subscription options, and allow payload-free publishes. Tests can use `createPubSub<Events>()` directly.

## Development

Use Node 24 (`nvm use` with nvm) and install dependencies with `npm ci`.

```bash
npm run lint          # Check TypeScript and React Hooks rules
npm run format:check  # Check formatting without writing files
npm run format        # Apply Prettier formatting
npm run typecheck     # Check TypeScript types
npm test              # Run Vitest once
npm run test:watch    # Rerun tests as files change
npm run test:coverage # Run Vitest with V8 coverage
npm run build         # Build the library into dist/
npm run site          # Build the documentation and interactive playground
npm run test:package  # Build and verify the npm tarball with Bash and tar
```

After `npm run site`, open `site/dist/index.html` directly in a browser.
The site uses the local browser build and generates its reference from this
README. Edit the page and playground in `site/`, then rebuild to see changes.

CI checks linting, formatting, types, coverage, the packaged library, examples, documentation build, and bundle sizes.
The coverage check requires 100% of lines, statements, functions, and branches across `src/`.
Open `coverage/index.html` after a coverage run to inspect individual files.

## Performance

Run `npm run size` after `npm ci` to rebuild and check all five JavaScript
entry points. These measurements are in bytes.

| Entry          | Minified | Minified + gzip |
| -------------- | -------: | --------------: |
| Core ESM       |      835 |             451 |
| React ESM      |    1,611 |             788 |
| Core CommonJS  |    1,503 |             731 |
| React CommonJS |    2,542 |           1,080 |
| Browser global |    1,294 |             684 |

The size check minifies in memory with esbuild and applies gzip level 9.
Each ESM measurement includes the shared code it imports. React and its JSX
runtime stay external. Treat each row independently. The package ships the
original builds and separate source maps.

CI fails if either size exceeds its baseline by more than 5%. For intentional
growth, explain the tradeoff in the PR and update the affected baseline in
`scripts/size.js` and this table together.

### Core benchmarks

Run `npm run bench` to build and benchmark the ESM core with Tinybench.
Each sample batches 1,000 operations. The script checks delivery counts or
cleanup after each batch and reports median batch time divided by 1,000.
Compare runs on the same machine under similar load. Timings do not gate CI.

The v1.1.0 baseline below uses the median of three runs on Node 24.24.0,
Linux x64, Intel Core i5-7360U. Each publish listener increments a counter.
The last two rows measure a complete registration and cleanup cycle.

| Operation                 | ns/op |
| ------------------------- | ----: |
| Publish to 0 listeners    |     8 |
| Publish to 1 listener     |   392 |
| Publish to 10 listeners   |   862 |
| Publish to 100 listeners  | 6,254 |
| Subscribe and unsubscribe |   196 |
| Register once and publish |   666 |

## Releases

For a change that should ship to npm, run `npm run changeset` and commit the
generated Markdown file in `.changeset/` with your PR. Choose patch for a fix,
minor for a backward-compatible feature, or major for a breaking change.
Describe the effect on users and include migration steps when needed.
Skip this step for internal tooling or documentation that needs no release.

After CI passes on `main`, Changesets opens or updates a **Release overhead-js**
PR with the version, lockfile, and changelog. Review those files before merging.
Merging that PR triggers another full CI run. The release workflow then packs
the library, publishes to npm, and creates a GitHub release and `vX.Y.Z` tag.

Publishing uses npm trusted publishing from `.github/workflows/release.yml`
in the GitHub `npm` environment restricted to `main`. Keep those names in sync
with npm's trusted publisher settings. No npm token is needed.

To troubleshoot a failed release, compare `npm view overhead-js version` with
`package.json`, the GitHub tag, and the release. Run
`npm run changeset -- publish-plan` to inspect pending work without publishing.
Retry **Release** from GitHub Actions on `main` after fixing the cause.
