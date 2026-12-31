import type { EventHandler } from './pubsub';

/** Report throws and returned promise rejections without interrupting delivery. */
export function isolate<T>(
  handler: EventHandler<T>,
  onError: (error: unknown, payload: T) => void,
): EventHandler<T> {
  async function report(error: unknown, payload: T) {
    try {
      await onError(error, payload);
    } catch (failure) {
      console.error('Overhead error reporter failed', failure);
    }
  }
  return (payload) => {
    try {
      const result: unknown = handler(payload);
      if (
        result != null &&
        (typeof result === 'object' || typeof result === 'function')
      ) {
        void Promise.resolve(result).catch((error) => report(error, payload));
      }
    } catch (error) {
      void report(error, payload);
    }
  };
}
