// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createPubSub } from '../src';
import { createOverhead } from '../src/react';
import { isolate } from '../src/isolate';

type Events = { save: number; reset: void };

it('isolates sync errors and async once rejections and preserves cleanup', async () => {
  const bus = createPubSub<Events>();
  const log = vi.fn(),
    next = vi.fn();
  const wrapped = isolate<number>(() => {
    throw Error('sync');
  }, log);
  const off = bus.subscribe('save', wrapped);
  expect(bus.subscribe('save', wrapped)).toBe(off);
  bus.once(
    'save',
    isolate(async () => {
      throw Error('async');
    }, log),
  );
  bus.subscribe('save', next);
  bus.publish('save', 3);
  expect(next).toHaveBeenCalledWith(3);
  expect(log).toHaveBeenCalledExactlyOnceWith(expect.any(Error), 3);
  off();
  bus.publish('save', 4);
  await Promise.resolve();
  expect(log).toHaveBeenCalledTimes(2);
  expect(bus.size()).toBe(1);
});

it('leaves other handlers fail-fast', () => {
  const bus = createPubSub<Events>();
  const log = vi.fn();
  bus.subscribe(
    'reset',
    isolate(() => {
      throw Error('handled');
    }, log),
  );
  bus.subscribe('reset', () => {
    throw Error('required');
  });
  expect(() => bus.publish('reset')).toThrow('required');
  expect(log).toHaveBeenCalledOnce();
});

it('handles a rejecting React listener and failing reporter', async () => {
  const App = createOverhead<Events>();
  const bus = createPubSub<Events>();
  const next = vi.fn(),
    log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const view = renderHook(
      () => {
        App.useSubscription(
          'save',
          isolate(
            async () => {
              throw Error('handler');
            },
            async () => {
              throw Error('reporter');
            },
          ),
        );
        App.useSubscription('save', next);
      },
      {
        wrapper: ({ children }) => (
          <App.Provider bus={bus}>{children}</App.Provider>
        ),
      },
    );
    bus.publish('save', 3);
    view.unmount();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(next).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledOnce();
    expect(bus.size()).toBe(0);
  } finally {
    log.mockRestore();
  }
});

it('keeps return values irrelevant', async () => {
  const log = vi.fn();
  await isolate(() => 123, log)(undefined);
  expect(log).not.toHaveBeenCalled();
});

it('accepts void and catches errors when resolving thenables', async () => {
  const log = vi.fn();
  isolate(() => {}, log)(1);
  isolate(() => () => {}, log)(2);
  isolate(
    () => ({
      get then() {
        throw Error('invalid thenable');
      },
    }),
    log,
  )(3);
  await Promise.resolve();
  expect(log).toHaveBeenCalledExactlyOnceWith(expect.any(Error), 3);
});

it('infers a numeric payload from the topic and remains abortable', () => {
  const bus = createPubSub<Events>();
  const controller = new AbortController();
  const seen: string[] = [];
  bus.subscribe(
    'save',
    isolate(
      (value) => {
        seen.push(value.toFixed());
      },
      (_error, value) => {
        seen.push(value.toFixed());
      },
    ),
    { signal: controller.signal },
  );
  bus.publish('save', 1);
  controller.abort();
  bus.publish('save', 2);
  expect(seen).toEqual(['1']);
});

it('logs a synchronous reporter failure once and continues delivery', () => {
  const bus = createPubSub<Events>();
  const failure = new Error('reporter failed');
  const next = vi.fn();
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    bus.subscribe(
      'save',
      isolate(
        () => {
          throw new Error('listener failed');
        },
        () => {
          throw failure;
        },
      ),
    );
    bus.subscribe('save', next);
    bus.publish('save', 2);
    expect(next).toHaveBeenCalledExactlyOnceWith(2);
    expect(log).toHaveBeenCalledExactlyOnceWith(
      'Overhead error reporter failed',
      failure,
    );
  } finally {
    log.mockRestore();
  }
});
