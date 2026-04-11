import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type PropsWithChildren,
} from 'react';

import {
  createPubSub,
  type EventHandler,
  type EventMap,
  type PubSub,
} from './pubsub';

const OverheadContext = createContext<PubSub<EventMap> | null>(null);

export type OverheadProviderProps<Events extends EventMap = EventMap> =
  PropsWithChildren<{
    bus?: PubSub<Events>;
  }>;

export function OverheadProvider<Events extends EventMap = EventMap>({
  bus,
  children,
}: OverheadProviderProps<Events>) {
  const busRef = useRef<PubSub<Events> | null>(bus ?? null);

  if (bus) {
    busRef.current = bus;
  } else if (!busRef.current) {
    busRef.current = createPubSub<Events>();
  }

  return (
    <OverheadContext.Provider value={busRef.current as PubSub<EventMap>}>
      {children}
    </OverheadContext.Provider>
  );
}

export function usePubSub<
  Events extends EventMap = EventMap,
>(): PubSub<Events> {
  const bus = useContext(OverheadContext);

  if (!bus) {
    throw new Error('usePubSub must be used within an OverheadProvider.');
  }

  return bus as PubSub<Events>;
}

export function usePublish<
  Events extends EventMap,
  Topic extends keyof Events & string,
>(topic: Topic) {
  const bus = usePubSub<Events>();

  return useCallback(
    (payload: Events[Topic]) => {
      bus.publish(topic, payload);
    },
    [bus, topic],
  );
}

export function useSubscription<
  Events extends EventMap,
  Topic extends keyof Events & string,
>(topic: Topic, handler: EventHandler<Events[Topic]>) {
  const bus = usePubSub<Events>();
  const handlerRef = useRef(handler);

  handlerRef.current = handler;

  useEffect(() => {
    return bus.subscribe(topic, (payload) => {
      handlerRef.current(payload);
    });
  }, [bus, topic]);
}
