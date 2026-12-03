# Knockdown: Tasks

Mark a task done only after its verification passes. Order follows the acceptance order in `requirements.md`.

## Phase A: Contact events in the core (K1)
- [x] A.1 Write core tests first: once per touch, payload orientation, opt-out, zone-only, removed body, unsubscribe, cleanup. Verify: the new tests fail before the implementation.
- [x] A.2 Implement `reportContacts`, `ContactEvent`, world and body `contact:start` / `contact:end`. Verify: `npm test -w @realityforge/core` passes.
- [x] A.3 Regression. Verify: hoop-game and ramp-lab tests pass unchanged.

## Phase B: Knockdown app (K2, K4)
- [x] B.1 Package `@realityforge/knockdown`, `PinCounter` with unit tests. Verify: unit tests pass.
- [x] B.2 `KnockdownGame` (lane, pins, ball, pit). Verify integration tests: centered roll ≥ 1, gutter roll = 0, first hit reported.
- [x] B.3 Reset, single count, frame-rate independence. Verify integration tests (K3.3, K4.3, K4.7).
- [x] B.4 UI: scene, direction, power, Roll, Reset pins, count, first hit. Verify: browser smoke test.

## Phase C: Delivery (K5)
- [x] C.1 Root `build`, `dev:knock` (port 5175), smoke check. Verify: `npm run build`, `npm run smoke` exit 0.
- [x] C.2 README: Knockdown and contact events API. Verify: manual review against K5.3.
- [x] C.3 Final: `npm test`, `npm run build`, `npm run smoke` exit 0. (Tests: 33 core + 22 hoop + 20 knockdown + 10 lab pass; build exit 0; smoke 24/24.)
