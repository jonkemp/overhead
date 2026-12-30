# overhead

Tiny, framework-agnostic pubsub core with a TypeScript-first API.

Use the core package anywhere JavaScript runs, and add the optional React package only when you want hooks and provider-based integration in React apps.

## When to use Pub/Sub

Publish/subscribe (Pub/Sub) lets one part of an application announce an event while other parts independently decide how to respond. It is particularly useful for:

- **Cross-component communication:** Send events between React components that aren't directly related in the component tree.
- **Decoupling application logic:** One module publishes an event without knowing which modules will respond.
- **Notifications:** Trigger toast messages, alerts, or status updates from anywhere in an application.
- **Analytics:** Publish user actions that analytics services can independently track.
- **Real-time applications:** Distribute WebSocket messages, chat events, or live updates.
- **Plugin architectures:** Allow independently developed modules to communicate through events.

### How does it compare to React state management?

| Approach        | Best use case                                  |
| --------------- | ---------------------------------------------- |
| Props           | Parent-to-child communication                  |
| React Context   | Shared state across components                 |
| Zustand / Redux | Global application state                       |
| Pub/Sub         | Broadcasting events across independent modules |
| TanStack Query  | Managing asynchronous server state             |

Pub/Sub communicates that something happened; it does not maintain the current state of your application. For example, publishing `userLoggedIn` makes sense. If components need to know whether a user is currently logged in, React Context or a state store is generally a better fit. A subscriber that starts listening after an event was published will not receive that earlier event.

In React, consider Pub/Sub when multiple independent parts of an application need to react to the same event, particularly when those parts shouldn't know about each other. For ordinary component communication, favor props, Context, or a state management library before introducing Pub/Sub.

## Install

```bash
npm install overhead-js
```

## Usage (ESM/CJS)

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

### TypeScript example: login events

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

## React Adapter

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

const testBus = createPubSub<Events>();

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
    <OverheadProvider bus={testBus}>
      <ToastListener />
      <ToastButton />
    </OverheadProvider>
  );
}
```

Use `bus` injection on `OverheadProvider` when you want a scoped event bus in tests.

## Usage (Script Tag)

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

## API

- createPubSub()
- subscribe(topic, handler, options?)
- once(topic, handler, options?)
- publish(topic, payload)
- clear(topic?)
- size(topic?)
- OverheadProvider
- usePubSub()
- usePublish(topic)
- useSubscription(topic, handler)

### Events without a payload

Declare a topic as `void` when the event itself is enough information.

```ts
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

Repeated `subscribe` calls with the same topic and handler keep the original
signal, if any. Each `once` call can use a separate signal.

### Delivery and cleanup

- `publish` calls handlers synchronously in subscription order. If a handler throws, the error reaches the publisher and delivery stops.
- Calling `subscribe` twice with the same function and topic creates one registration. Either cleanup function removes it. Repeating cleanup leaves later registrations intact.
- Each publish starts with the current registrations. New registrations wait for the next publish, including a nested publish. Unsubscribing or clearing skips pending handlers that were removed.
- `size(topic)` counts registrations for one topic, and `size()` counts them across all topics. Use `clear(topic)` to remove one topic's handlers or `clear()` to remove all handlers.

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
npm run test:package  # Build and verify the npm tarball with Bash and tar
```

CI checks linting, formatting, types, coverage, and the packaged library.
The coverage check requires 100% of lines, statements, functions, and branches across `src/`.
Open `coverage/index.html` after a coverage run to inspect individual files.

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
