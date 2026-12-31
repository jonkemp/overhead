#!/usr/bin/env bash
set -euo pipefail

# Resolve React and TypeScript from the project, and overhead-js from the tarball.
fixture=$(mktemp -d "$PWD/.package-test.XXXXXXXX")
trap 'rm -rf "$fixture"' EXIT
archive=$(npm pack --silent --pack-destination "$fixture")
cd "$fixture"
mkdir -p node_modules/overhead-js
tar -xzf "$archive" -C node_modules/overhead-js --strip-components=1
echo '{"private":true,"type":"module"}' > package.json

node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';

const require = createRequire(import.meta.url);
for (const api of [await import('overhead-js/isolate'), require('overhead-js/isolate')]) {
  const errors = [];
  const handler = api.isolate(async () => { throw new Error('test'); }, (error, id) => errors.push([error.message, id]));
  handler(3);
  await Promise.resolve();
  assert.deepEqual(errors, [['test', 3]]);
}
const browser = {};
runInNewContext(readFileSync('node_modules/overhead-js/dist/index.global.js', 'utf8'), browser);
for (const api of [await import('overhead-js'), require('overhead-js'), browser.Overhead]) {
  const bus = api.createPubSub();
  const seen = [];
  bus.once('logout', value => seen.push(value));
  bus.publish('logout');
  assert.deepEqual(seen, [undefined]);
  seen.length = 0;
  bus.once('count', value => seen.push(value));
  bus.publish('count', 1);
  bus.publish('count', 2);
  assert.deepEqual(seen, [1]);
  let received;
  bus.subscribe('message', value => { received = value; });
  bus.publish('message', 'ok');
  assert.equal(received, 'ok');
}
for (const api of [await import('overhead-js/react'), require('overhead-js/react')]) {
  for (const name of ['createOverhead', 'OverheadProvider', 'usePubSub', 'useSubscription', 'usePublish']) {
    assert.equal(typeof api[name], 'function');
  }
}
JS

cat > consumer.mts <<'TS'
import { createPubSub, type SubscriptionOptions } from 'overhead-js';
import { createOverhead, usePublish } from 'overhead-js/react';

import { isolate } from 'overhead-js/isolate';
const guarded = isolate<number>(value => value.toFixed(), (_err, value) => value.toFixed());
guarded(1);
// @ts-expect-error Typed payloads must match
guarded('wrong');
type Events = { count: number; logout: void };
const App = createOverhead<Events>();
App.useSubscription('count', value => value.toFixed());
App.usePublish('logout')();
App.usePublish('count')(1);
// @ts-expect-error Unknown topic
App.usePublish('missing');
// @ts-expect-error Wrong payload
App.usePublish('count')('1');
// @ts-expect-error Wrong handler
App.useSubscription('count', (value: string) => {});
// @ts-expect-error Raw bus uses the same map
App.usePubSub().publish('missing', 1);
const bus = createPubSub<Events>();
bus.publish('logout');
bus.publish('logout', undefined);
usePublish<Events, 'logout'>('logout')();
// @ts-expect-error A never payload cannot be published
createPubSub<{ disabled: never }>().publish('disabled');
// @ts-expect-error Non-void topics require a payload
bus.publish('count');
// @ts-expect-error A void event cannot carry a number
bus.publish('logout', 1);
// @ts-expect-error A mixed topic might require a payload
bus.publish(Math.random() ? 'count' : 'logout');
// @ts-expect-error React publishers require non-void payloads
usePublish<Events, 'count'>('count')();
// @ts-expect-error React void publishers reject other payloads
usePublish<Events, 'logout'>('logout')(1);
const options: SubscriptionOptions = { signal: new AbortController().signal };
bus.subscribe('count', value => value.toFixed(), options);
bus.once('count', value => value.toFixed(), options);
// @ts-expect-error A controller is not a signal
bus.subscribe('count', () => {}, { signal: new AbortController() });
const cancel = bus.once('count', value => value.toFixed());
cancel();
// @ts-expect-error Unknown topic
bus.once('missing', () => {});
// @ts-expect-error Payload is a number
bus.once('count', value => value.toUpperCase());
bus.publish('count', 1);
// @ts-expect-error Unknown topic
bus.publish('missing', 1);
// @ts-expect-error Incorrect payload
bus.publish('count', 'one');
// @ts-expect-error React must preserve the event payload type
usePublish<Events, 'count'>('count')('one');
TS
cp consumer.mts consumer.cts
../node_modules/.bin/tsc --strict --noEmit --module NodeNext --target ES2019 consumer.mts consumer.cts
