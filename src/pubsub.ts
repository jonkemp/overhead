export type EventMap = Record<string, unknown>;

export type EventHandler<Payload> = (payload: Payload) => void;

export type Unsubscribe = () => void;

export interface PubSub<Events extends EventMap = EventMap> {
  subscribe<Topic extends keyof Events & string>(
    topic: Topic,
    handler: EventHandler<Events[Topic]>,
  ): Unsubscribe;
  once<Topic extends keyof Events & string>(
    topic: Topic,
    handler: EventHandler<Events[Topic]>,
  ): Unsubscribe;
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

  const subscribe: PubSub<Events>['subscribe'] = (topic, handler) => {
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

      current.delete(key);
      if (current.size === 0) {
        topicHandlers.delete(topic);
      }
    };

    handlers.set(key, unsubscribe);
    topicHandlers.set(topic, handlers);
    return unsubscribe;
  };

  const once: PubSub<Events>['once'] = (topic, handler) => {
    const unsubscribe = subscribe(topic, (payload) => {
      unsubscribe();
      handler(payload);
    });
    return unsubscribe;
  };

  const publish: PubSub<Events>['publish'] = (topic, payload) => {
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
      topicHandlers.delete(topic);
      return;
    }

    topicHandlers.clear();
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
