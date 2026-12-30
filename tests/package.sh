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
const browser = {};
runInNewContext(readFileSync('node_modules/overhead-js/dist/index.global.js', 'utf8'), browser);
for (const api of [await import('overhead-js'), require('overhead-js'), browser.Overhead]) {
  const bus = api.createPubSub();
  const seen = [];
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
  for (const name of ['OverheadProvider', 'usePubSub', 'useSubscription', 'usePublish']) {
    assert.equal(typeof api[name], 'function');
  }
}
JS

cat > consumer.mts <<'TS'
import { createPubSub, type SubscriptionOptions } from 'overhead-js';
import { usePublish } from 'overhead-js/react';

type Events = { count: number };
const bus = createPubSub<Events>();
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
