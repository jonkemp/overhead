import { describe, expect, it, vi } from 'vitest';

import { createPubSub } from '../src';

describe('createPubSub', () => {
  it('delivers void events to regular and one-time subscribers', () => {
    const bus = createPubSub<{ logout: void; count: number }>();
    const handler = vi.fn();
    const once = vi.fn();
    bus.subscribe('logout', handler);
    bus.once('logout', once);
    bus.publish('logout');
    bus.publish('logout', undefined);
    expect(handler.mock.calls).toEqual([[undefined], [undefined]]);
    expect(once.mock.calls).toEqual([[undefined]]);
  });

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

  it('removes a one-time listener before nested delivery', () => {
    const bus = createPubSub<{ count: number }>();
    const values: number[] = [];
    bus.once('count', (value) => {
      values.push(value);
      expect(bus.size('count')).toBe(0);
      bus.publish('count', value + 1);
    });

    expect(bus.size()).toBe(1);
    bus.publish('count', 1);
    bus.publish('count', 3);
    expect(values).toEqual([1]);
  });

  it('keeps one-time registrations independent of each other and subscribe', () => {
    const bus = createPubSub();
    const handler = vi.fn();
    bus.subscribe('a', handler);
    const cancel = bus.once('a', handler);
    bus.once('a', handler);
    expect(bus.size('a')).toBe(3);
    cancel();
    cancel();
    bus.publish('a', 1);
    bus.publish('a', 2);
    expect(handler.mock.calls).toEqual([[1], [1], [2]]);
    expect(bus.size()).toBe(1);
  });

  it('clears one-time listeners by topic or across the bus', () => {
    const bus = createPubSub();
    const handler = vi.fn();
    bus.once('a', handler);
    bus.once('b', handler);
    bus.clear('a');
    bus.publish('a', 1);
    expect(bus.size('b')).toBe(1);
    bus.clear();
    bus.publish('b', 2);
    expect(handler).not.toHaveBeenCalled();
  });

  it('consumes a one-time listener even when it throws', () => {
    const bus = createPubSub();
    bus.once('a', () => {
      throw new Error('failed');
    });
    expect(() => bus.publish('a', 1)).toThrow('failed');
    expect(bus.size()).toBe(0);
    expect(() => bus.publish('a', 2)).not.toThrow();
  });
});

describe('AbortSignal', () => {
  it('cancels shared subscriptions during delivery without affecting other listeners', () => {
    const bus = createPubSub();
    const controller = new AbortController();
    const { signal } = controller;
    const handler = vi.fn();
    bus.subscribe('a', () => controller.abort());
    bus.subscribe('a', handler, { signal });
    bus.once('b', handler, { signal });
    bus.subscribe('c', handler);

    bus.publish('a', 1);
    bus.publish('b', 2);
    bus.publish('c', 3);
    expect(handler.mock.calls).toEqual([[3]]);
    expect(bus.size()).toBe(2);
  });

  it('ignores already aborted signals, even for an existing handler', () => {
    const bus = createPubSub();
    const controller = new AbortController();
    controller.abort();
    const { signal } = controller;
    const handler = vi.fn();
    bus.subscribe('a', handler);
    bus.subscribe('a', handler, { signal })();
    bus.once('b', handler, { signal });
    expect(bus.size('a')).toBe(1);
    expect(bus.size('b')).toBe(0);
  });

  it('keeps the original signal when a handler is registered twice', () => {
    const bus = createPubSub();
    const first = new AbortController();
    const second = new AbortController();
    const handler = vi.fn();
    bus.subscribe('a', handler, { signal: first.signal });
    bus.subscribe('a', handler, { signal: second.signal });
    second.abort();
    expect(bus.size()).toBe(1);
    first.abort();
    expect(bus.size()).toBe(0);
  });

  it('detaches abort listeners on manual cleanup, delivery and clear', () => {
    const bus = createPubSub();
    const { signal } = new AbortController();
    const remove = vi.spyOn(signal, 'removeEventListener');
    const handler = vi.fn();
    const off = bus.subscribe('a', handler, { signal });
    const once = bus.once('a', handler, { signal });
    const other = bus.subscribe('b', handler, { signal });
    const pending = bus.once('c', handler, { signal });
    off();
    off();
    expect(remove).toHaveBeenCalledWith('abort', off);
    bus.publish('a', 1);
    expect(remove).toHaveBeenCalledWith('abort', once);
    bus.clear('b');
    expect(remove).toHaveBeenCalledWith('abort', other);
    bus.clear();
    expect(remove).toHaveBeenCalledWith('abort', pending);
    expect(remove).toHaveBeenCalledTimes(4);
    expect(handler).toHaveBeenCalledOnce();
  });
});
