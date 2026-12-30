---
'overhead-js': minor
---

Pass `{ signal }` to `subscribe` or `once` to cancel one or more listeners with an `AbortController`. Already aborted signals skip registration.
