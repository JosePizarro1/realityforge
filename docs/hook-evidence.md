# Hook evidence

Hook: `.kiro/hooks/test-core-on-save.json` (trigger `PostFileSave`, matcher `packages/core/`, command `npm test -w @realityforge/core 2>&1 | tail -30`).

## Run 1 (build session)

- Real change: new test `getBody finds a live body and returns undefined once it is removed` saved in `packages/core/test/world.test.ts`.
- Automatic trigger: **not observed.** After the save, the agent received no hook output. The hook creation tool reported that the hook becomes active at the next session start, so this was expected.
- Hook command run by hand at 2026-12-02 19:57:03 -05, same command as the hook:

```

> @realityforge/core@0.1.0 test
> vitest run


 RUN  v3.2.7 /Users/parzival/JOse/realityforge/packages/core

 ✓ test/model.test.ts (4 tests) 15ms
stderr | test/world.test.ts > R1 bodies and bounce > ball falls, hits the floor and bounces up with less energy
using deprecated parameters for the initialization function; pass a single object instead

 ✓ test/world.test.ts (18 tests) 106ms

 Test Files  2 passed (2)
      Tests  22 passed (22)
   Start at  19:57:02
   Duration  913ms (transform 129ms, setup 0ms, collect 320ms, tests 121ms, environment 0ms, prepare 278ms)
```

## Run 2 (new session): to fill in

1. Open the project in a new Kiro session.
2. Save any file under `packages/core/` (for example add a comment to `packages/core/src/world.ts`).
3. Record here whether the hook fired and paste its output. If it did not fire, check the hook format against the current Kiro hooks documentation.

Status: automatic firing **unconfirmed**.
