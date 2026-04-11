// @vitest-environment jsdom

import { render, renderHook } from '@testing-library/react';
import { act, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { createPubSub } from '../src';
import {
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
});
