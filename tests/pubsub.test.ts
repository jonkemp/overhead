import { describe, expect, it, test, vi } from 'vitest';

import { createPubSub } from '../src';

describe('createPubSub', () => {
  it('publishes payloads to subscribed handlers', () => {
    const bus = createPubSub<{ message: string }>();
    const handler = vi.fn<(payload: string) => void>();

    bus.subscribe('message', handler);
    bus.publish('message', 'hello');

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith('hello');
  });

  it('returns an unsubscribe function', () => {
    const bus = createPubSub<{ count: number }>();
    const handler = vi.fn<(payload: number) => void>();

    const unsubscribe = bus.subscribe('count', handler);
    unsubscribe();
    bus.publish('count', 1);

    expect(handler).not.toHaveBeenCalled();
  });

  it('clears handlers for a specific topic', () => {
    const bus = createPubSub<{ first: number; second: number }>();
    const first = vi.fn<(payload: number) => void>();
    const second = vi.fn<(payload: number) => void>();

    bus.subscribe('first', first);
    bus.subscribe('second', second);

    bus.clear('first');
    bus.publish('first', 1);
    bus.publish('second', 2);

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith(2);
  });

  test.todo('supports one-time listeners in a future release');
});
