export type EventMap = Record<string, unknown>;

export type EventHandler<Payload> = (payload: Payload) => void;

export type Unsubscribe = () => void;

export interface PubSub<Events extends EventMap = EventMap> {
  subscribe<Topic extends keyof Events & string>(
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
  const topicHandlers = new Map<string, Set<EventHandler<unknown>>>();

  const subscribe: PubSub<Events>['subscribe'] = (topic, handler) => {
    const handlers =
      topicHandlers.get(topic) ?? new Set<EventHandler<unknown>>();
    handlers.add(handler as EventHandler<unknown>);
    topicHandlers.set(topic, handlers);

    return () => {
      const currentHandlers = topicHandlers.get(topic);
      if (!currentHandlers) {
        return;
      }

      currentHandlers.delete(handler as EventHandler<unknown>);
      if (currentHandlers.size === 0) {
        topicHandlers.delete(topic);
      }
    };
  };

  const publish: PubSub<Events>['publish'] = (topic, payload) => {
    const handlers = topicHandlers.get(topic);
    if (!handlers || handlers.size === 0) {
      return;
    }

    handlers.forEach((handler) => {
      handler(payload as unknown);
    });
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
    publish,
    clear,
    size,
  };
}
