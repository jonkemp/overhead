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

export type OverheadProviderProps<Events extends EventMap = EventMap> =
  PropsWithChildren<{
    bus?: PubSub<Events>;
  }>;

function createBindings() {
  const OverheadContext = createContext<PubSub<EventMap> | null>(null);

  function OverheadProvider<Events extends EventMap = EventMap>({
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

  function usePubSub<Events extends EventMap = EventMap>(): PubSub<Events> {
    const bus = useContext(OverheadContext);

    if (!bus) {
      throw new Error('usePubSub must be used within an OverheadProvider.');
    }

    return bus as PubSub<Events>;
  }

  function usePublish<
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

  function useSubscription<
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

  return { Provider: OverheadProvider, usePubSub, usePublish, useSubscription };
}

export const {
  Provider: OverheadProvider,
  usePubSub,
  usePublish,
  useSubscription,
} = createBindings();

/** Create once at module scope. Each provider owns its bus unless one is supplied. */
export const createOverhead: <Events extends EventMap>() => {
  Provider: typeof OverheadProvider<Events>;
  usePubSub: typeof usePubSub<Events>;
  usePublish<Topic extends keyof Events & string>(
    topic: Topic,
  ): (payload: Events[Topic]) => void;
  useSubscription<Topic extends keyof Events & string>(
    topic: Topic,
    handler: EventHandler<Events[Topic]>,
  ): void;
} = createBindings;
