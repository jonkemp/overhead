---
'overhead-js': minor
---

Add `bus.once(topic, handler)` for one-time subscriptions. The returned function cancels a pending listener. Each listener removes itself before calling the handler, including when the handler publishes again or throws.
