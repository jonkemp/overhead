# Working on overhead

Edit typed event handling in `src/pubsub.ts` and check the public exports in `src/index.ts`. Keep React bindings in `src/react.tsx`. The core entry point also builds as the browser global `Overhead`.

Exercise subscription cleanup and topic isolation in `tests/pubsub.test.ts`. Check React lifecycle behavior separately in `tests/react.test.tsx`.

## Verification

Use Node 24 and `npm ci`. Run `npm run typecheck` and `npm test` for TypeScript and Vitest. Run `npm run build` to verify the tsup outputs in `dist/`, including ESM, CommonJS and declarations. React stays external in the module builds.
