export type EventMap = Record<string, unknown>;

export type EventHandler<Payload> = (payload: Payload) => void;

type PayloadFreeTopics<Events> = {
  [Topic in keyof Events]-?: [Events[Topic]] extends [never]
    ? never
    : [Events[Topic]] extends [void]
      ? Topic
      : never;
}[keyof Events] &
  string;

export type Unsubscribe = () => void;

export interface SubscriptionOptions {
  signal?: AbortSignal;
}

export interface PubSub<Events extends EventMap = EventMap> {
  subscribe<Topic extends keyof Events & string>(
    topic: Topic,
    handler: EventHandler<Events[Topic]>,
    options?: SubscriptionOptions,
  ): Unsubscribe;
  once<Topic extends keyof Events & string>(
    topic: Topic,
    handler: EventHandler<Events[Topic]>,
    options?: SubscriptionOptions,
  ): Unsubscribe;
  publish(topic: PayloadFreeTopics<Events>): void;
  publish<Topic extends keyof Events & string>(
    topic: Topic,
    payload: Events[Topic],
  ): void;
  clear(topic?: keyof Events & string): void;
  size(topic?: keyof Events & string): number;
}

export function createPubSub<
  Events extends EventMap = EventMap,
>(): PubSub<Events> {
  type Registrations = Map<EventHandler<unknown>, Unsubscribe>;
  const topicHandlers = new Map<string, Registrations>();

  const subscribe: PubSub<Events>['subscribe'] = (
    topic,
    handler,
    { signal } = {},
  ) => {
    if (signal?.aborted) {
      return () => {};
    }

    const key = handler as EventHandler<unknown>;
    const handlers: Registrations = topicHandlers.get(topic) ?? new Map();
    const existing = handlers.get(key);
    if (existing) {
      return existing;
    }

    // The cleanup function identifies this registration even if the handler is reused.
    const unsubscribe = () => {
      const current = topicHandlers.get(topic);
      if (!current || current.get(key) !== unsubscribe) {
        return;
      }

      signal?.removeEventListener('abort', unsubscribe);
      current.delete(key);
      if (current.size === 0) {
        topicHandlers.delete(topic);
      }
    };

    handlers.set(key, unsubscribe);
    topicHandlers.set(topic, handlers);
    signal?.addEventListener('abort', unsubscribe, { once: true });
    return unsubscribe;
  };

  const once: PubSub<Events>['once'] = (topic, handler, options) => {
    const unsubscribe = subscribe(
      topic,
      (payload) => {
        unsubscribe();
        handler(payload);
      },
      options,
    );
    return unsubscribe;
  };

  const publish: PubSub<Events>['publish'] = (
    topic: string,
    payload?: unknown,
  ) => {
    const handlers = topicHandlers.get(topic);
    if (!handlers) {
      return;
    }

    for (const [handler, registration] of Array.from(handlers)) {
      if (topicHandlers.get(topic)?.get(handler) === registration) {
        handler(payload);
      }
    }
  };

  const clear: PubSub<Events>['clear'] = (topic) => {
    if (typeof topic === 'string') {
      topicHandlers.get(topic)?.forEach((unsubscribe) => unsubscribe());
      return;
    }

    topicHandlers.forEach((handlers) => {
      handlers.forEach((unsubscribe) => unsubscribe());
    });
  };

  const size: PubSub<Events>['size'] = (topic) => {
    if (typeof topic === 'string') {
      return topicHandlers.get(topic)?.size ?? 0;
    }

    let total = 0;
    topicHandlers.forEach((handlers) => {
      total += handlers.size;
    });
    return total;
  };

  return {
    subscribe,
    once,
    publish,
    clear,
    size,
  };
}
