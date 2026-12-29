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

  it('keeps duplicate handlers unique and cleanup scoped to one registration', () => {
    const bus = createPubSub();
    const handler = vi.fn();
    const off = bus.subscribe('a', handler);
    const duplicate = bus.subscribe('a', handler);
    bus.subscribe('b', handler);
    expect(bus.size('a')).toBe(1);
    expect(bus.size()).toBe(2);

    off();
    bus.subscribe('a', handler);
    off();
    duplicate();
    expect(bus.size()).toBe(2);

    bus.clear();
    expect(bus.size()).toBe(0);
  });

  it('ignores stale cleanup after clearing and resubscribing', () => {
    const bus = createPubSub();
    const handler = vi.fn();
    const off = bus.subscribe('a', handler);
    bus.clear('a');
    bus.subscribe('a', handler);
    off();
    bus.publish('a', 1);
    expect(handler).toHaveBeenCalledOnce();
  });

  it('skips removed handlers and defers new registrations until the next publish', () => {
    const bus = createPubSub();
    const calls: string[] = [];
    const last = () => calls.push('last');
    const added = () => calls.push('added');
    const stopFirst = bus.subscribe('a', () => {
      calls.push('first');
      stopFirst();
      stopLast();
      bus.subscribe('a', added);
      bus.subscribe('a', last);
    });
    bus.subscribe('a', () => calls.push('middle'));
    const stopLast = bus.subscribe('a', last);

    bus.publish('a', 1);
    expect(calls).toEqual(['first', 'middle']);
    bus.publish('a', 2);
    expect(calls).toEqual(['first', 'middle', 'middle', 'added', 'last']);
  });

  it('stops pending delivery when the topic is cleared', () => {
    const bus = createPubSub();
    const pending = vi.fn();
    bus.subscribe('a', () => bus.clear('a'));
    bus.subscribe('a', pending);
    bus.publish('a', 1);
    expect(pending).not.toHaveBeenCalled();
  });

  it('propagates subscriber errors and stops delivery', () => {
    const bus = createPubSub();
    const pending = vi.fn();
    bus.subscribe('a', () => {
      throw new Error('subscriber failed');
    });
    bus.subscribe('a', pending);
    expect(() => bus.publish('a', 1)).toThrow('subscriber failed');
    expect(pending).not.toHaveBeenCalled();
  });

  test.todo('supports one-time listeners in a future release');
});
