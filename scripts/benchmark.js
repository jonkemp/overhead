import console from 'node:console';
import assert from 'node:assert/strict';
import { cpus } from 'node:os';
import process from 'node:process';
import { Bench } from 'tinybench';
import { createPubSub } from 'overhead-js';

const batch = 1000;
const bench = new Bench({ time: 1000, warmupTime: 300, throws: true });

for (const listeners of [0, 1, 10, 100]) {
  const bus = createPubSub();
  let deliveries = 0;
  for (let i = 0; i < listeners; i++) {
    bus.subscribe('tick', () => deliveries++);
  }

  bench.add(`publish to ${listeners}`, () => {
    const before = deliveries;
    for (let i = 0; i < batch; i++) bus.publish('tick', i);
    assert.equal(deliveries - before, batch * listeners);
  });
}

const bus = createPubSub();
const handler = () => {};
bench.add('subscribe + unsubscribe', () => {
  for (let i = 0; i < batch; i++) {
    const off = bus.subscribe('tick', handler);
    off();
  }
  assert.equal(bus.size(), 0);
});
bench.add('once + publish', () => {
  for (let i = 0; i < batch; i++) {
    bus.once('tick', handler);
    bus.publish('tick', i);
  }
  assert.equal(bus.size(), 0);
});

console.log(process.version, process.platform, process.arch, cpus()[0].model);
await bench.run();
for (const { name, result } of bench.tasks) {
  const ns = (result.latency.p50 * 1e6) / batch;
  console.log(
    `${name}: ${ns.toFixed(1)} ns/op (median of ${result.latency.samplesCount} batches)`,
  );
}
