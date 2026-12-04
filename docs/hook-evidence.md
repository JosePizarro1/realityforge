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

## Run 2 (session of 2026-12-02/03: Knockdown and photo capture)

Automatic trigger: **not observed.**

- Real changes under `packages/core/` in this session:
  - The agent wrote `packages/core/test/contacts.test.ts` with its file-write tool.
  - The agent edited `packages/core/src/world.ts`, `types.ts` and `index.ts` with a shell script.
- No hook output reached the agent after any of these writes. A hook that is configured to fire only on editor saves (`PostFileSave`) may not fire on agent or shell writes. A human save in the editor was not tested.
- The core tests were run explicitly instead: `npm test -w @realityforge/core`, 33 tests passed.

### Exit code fix

The previous command was `npm test -w @realityforge/core 2>&1 | tail -30`. The pipe returns the exit code of `tail`, so a failing test run still reported success. The check was run on 2026-12-03 11:12 -05, forcing a failure with a test file that does not exist:

| Command | Forced failure | Real run |
|---|---|---|
| `npm test -w @realityforge/core -- test/does-not-exist.test.ts 2>&1 \| tail -30` | exit **0** (failure hidden) | |
| `npm test -w @realityforge/core -- test/does-not-exist.test.ts` | exit **1** | |
| `npm test -w @realityforge/core` | | exit 0, 33 tests passed |

The hook now runs `npm test -w @realityforge/core` with no pipe. The hook tool reported that the change becomes active at the next session start.

## Still pending

Confirm automatic firing: in a new session, save a file under `packages/core/` from the editor and record here whether the hook output appears. Until then, automatic execution is **unconfirmed**. Local delivery does not depend on it, because `npm test` runs the same suite.
