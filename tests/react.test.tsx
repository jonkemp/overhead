// @vitest-environment jsdom

import { render, renderHook } from '@testing-library/react';
import { act, StrictMode, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { createPubSub } from '../src';
import {
  createOverhead,
  OverheadProvider,
  usePubSub,
  usePublish,
  useSubscription,
} from '../src/react';

type TestEvents = {
  ping: { ok: boolean };
  score: number;
};

describe('React adapter', () => {
  it('publishes void events without a payload', () => {
    type Events = { logout: void };
    const bus = createPubSub<Events>();
    const handler = vi.fn();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <OverheadProvider bus={bus}>{children}</OverheadProvider>
    );
    const { result } = renderHook(
      () => {
        useSubscription<Events, 'logout'>('logout', handler);
        return usePublish<Events, 'logout'>('logout');
      },
      { wrapper },
    );

    act(() => result.current());
    expect(handler).toHaveBeenCalledWith(undefined);
  });

  it('throws when usePubSub is called outside the provider', () => {
    expect(() => renderHook(() => usePubSub<TestEvents>())).toThrow(
      'usePubSub must be used within an OverheadProvider.',
    );
  });

  it('reuses an injected bus so tests can scope events explicitly', () => {
    const bus = createPubSub<TestEvents>();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <OverheadProvider bus={bus}>{children}</OverheadProvider>
    );

    const { result } = renderHook(() => usePubSub<TestEvents>(), { wrapper });

    expect(result.current).toBe(bus);
  });

  it('keeps the default bus across provider rerenders', () => {
    const { result, rerender } = renderHook(() => usePubSub<TestEvents>(), {
      wrapper: OverheadProvider,
    });
    const original = result.current;
    rerender();
    expect(result.current).toBe(original);
  });

  it('creates isolated provider buses by default', () => {
    const firstWrapper = ({ children }: { children: ReactNode }) => (
      <OverheadProvider>{children}</OverheadProvider>
    );
    const secondWrapper = ({ children }: { children: ReactNode }) => (
      <OverheadProvider>{children}</OverheadProvider>
    );

    const first = renderHook(() => usePubSub<TestEvents>(), {
      wrapper: firstWrapper,
    });
    const second = renderHook(() => usePubSub<TestEvents>(), {
      wrapper: secondWrapper,
    });

    expect(first.result.current).not.toBe(second.result.current);
  });

  it('subscribes React handlers through the provider bus', () => {
    const bus = createPubSub<TestEvents>();
    const handler = vi.fn<(payload: TestEvents['ping']) => void>();

    function Subscriber() {
      useSubscription<TestEvents, 'ping'>('ping', handler);
      return null;
    }

    render(
      <OverheadProvider bus={bus}>
        <Subscriber />
      </OverheadProvider>,
    );

    act(() => {
      bus.publish('ping', { ok: true });
    });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ ok: true });
  });

  it('publishes through usePublish', () => {
    const bus = createPubSub<TestEvents>();
    const handler = vi.fn<(payload: number) => void>();
    bus.subscribe('score', handler);

    const wrapper = ({ children }: { children: ReactNode }) => (
      <OverheadProvider bus={bus}>{children}</OverheadProvider>
    );

    const { result } = renderHook(
      () => usePublish<TestEvents, 'score'>('score'),
      { wrapper },
    );

    act(() => {
      result.current(42);
    });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(42);
  });

  it('updates handlers, moves topics and cleans up in Strict Mode', () => {
    type Events = { a: number; b: number };
    const bus = createPubSub<Events>();
    const first = vi.fn();
    const next = vi.fn();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <StrictMode>
        <OverheadProvider bus={bus}>{children}</OverheadProvider>
      </StrictMode>
    );

    const { rerender, unmount } = renderHook(
      ({
        topic,
        handler,
      }: {
        topic: keyof Events;
        handler: (n: number) => void;
      }) => useSubscription<Events, keyof Events>(topic, handler),
      { wrapper, initialProps: { topic: 'a' as keyof Events, handler: first } },
    );

    expect(bus.size()).toBe(1);
    rerender({ topic: 'a', handler: next });
    bus.publish('a', 1);
    expect(first).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(1);

    rerender({ topic: 'b', handler: next });
    expect(bus.size('a')).toBe(0);
    bus.publish('b', 2);
    expect(next).toHaveBeenCalledWith(2);
    unmount();
    expect(bus.size()).toBe(0);
  });
});

describe('createOverhead', () => {
  it('keeps nested factories isolated and cleans up an injected bus', () => {
    const Editor = createOverhead<TestEvents>();
    const Preview = createOverhead<TestEvents>();
    const bus = createPubSub<TestEvents>();
    const saved = vi.fn();
    const previewed = vi.fn();
    const { result, unmount } = renderHook(
      () => {
        Editor.useSubscription('score', saved);
        Preview.useSubscription('score', previewed);
        return Editor.usePublish('score');
      },
      {
        wrapper: ({ children }) => (
          <Editor.Provider bus={bus}>
            <Preview.Provider>{children}</Preview.Provider>
          </Editor.Provider>
        ),
      },
    );
    result.current(42);
    expect(saved).toHaveBeenCalledWith(42);
    expect(previewed).not.toHaveBeenCalled();
    unmount();
    expect(bus.size()).toBe(0);
  });

  it('creates a separate bus for each mounted provider', () => {
    const App = createOverhead<TestEvents>();
    const mount = () => renderHook(App.usePubSub, { wrapper: App.Provider });
    expect(mount().result.current).not.toBe(mount().result.current);
  });
});
