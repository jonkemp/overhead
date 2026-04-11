# overhead

Tiny, framework-agnostic pubsub core with a TypeScript-first API.

Core stays framework-agnostic. React support ships as a thin optional adapter on a separate entrypoint.

## Install

```bash
npm install overhead
```

## Usage (ESM/CJS)

```ts
import { createPubSub } from 'overhead';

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

## React Adapter

```tsx
import { createPubSub } from 'overhead';
import { OverheadProvider, usePublish, useSubscription } from 'overhead/react';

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
<script src="https://unpkg.com/overhead/dist/index.global.js"></script>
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
- subscribe(topic, handler)
- publish(topic, payload)
- clear(topic?)
- size(topic?)
- OverheadProvider
- usePubSub()
- usePublish(topic)
- useSubscription(topic, handler)

## Scripts

```bash
npm run test
npm run build
npm run typecheck
```
