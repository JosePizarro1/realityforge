# Knockdown: Design

## Layout

```
packages/core/        + reportContacts, contact:start / contact:end
apps/knockdown/       Vite app, owns pin counting (PinCounter) and the bowling UI
```

## Core change (K1)

```ts
world.addBody({ ..., reportContacts: true });

interface ContactEvent { bodyA: string; bodyB: string; time: number }

world.on('contact:start' | 'contact:end', (e: ContactEvent) => ...) -> unsubscribe
body.on('contact:start' | 'contact:end', (e: ContactEvent) => ...) -> unsubscribe  // bodyA === body.id
```

| Topic | Decision | Reason |
|---|---|---|
| Opt-in | `reportContacts: true` sets Rapier `ActiveEvents.COLLISION_EVENTS` on that body's collider | Rapier reports a pair when either collider has the flag, which matches K1.1. Bodies without the flag add no events (K1.4). |
| Source of events | The existing `EventQueue`, drained once per fixed step | Same mechanism as zones. Start/stop are edge events, so one per touch (K1.2). |
| Routing | If either handle is a zone collider, dispatch as a zone event; if both are body colliders, dispatch as a contact | Zones stay zone-only (K1.5). |
| Removed bodies | Their collider handle is dropped from `bodyByCollider`; events with an unknown handle are ignored | Late stop events from Rapier for a removed collider never reach the app (K1.7). |
| Body-level payload | `bodyA` is the subscribed body | A handler on the ball reads the other object from `bodyB` without checking both fields. |
| Order | World event first uses Rapier's pair order; per-body events emitted for A then B, then world | Deterministic for the same step sequence. |

## Knockdown geometry

Coordinates: the bowler stands at `z = 0` and rolls toward `-z`. The lane top is `y = 0`.

- Lane: fixed box, half extents `{0.525, 0.1, 6}`, centered at `{0, -0.1, -5.5}` (from `z = 0.5` to `z = -11.5`). Friction 0.2.
- Pins: box half extents `{0.06, 0.19, 0.06}`, mass 1.5 kg. Spacing 0.3048 m, row step `0.3048 * sqrt(3)/2`. Head pin at `z = -10`. Pin `n` in row `r`, index `i` (left to right as seen by the bowler): `x = (i - r/2) * spacing`, `z = -10 - r * rowStep`, `n = r(r+1)/2 + i + 1`.
- Ball: sphere radius 0.109, mass 7 kg, start `{0, 0.109, 0}`, `reportContacts: true`. Held with `setActive(false)` while ready.
- Pit: zone from `z = -11.5` to `z = -13`, `y` from `-1.5` to `0.4`, plus a fixed pit floor at `y = -1.5` so falling pins stop.
- Roll: velocity `power * (sin(yaw), 0, -cos(yaw))`, applied as `mass * velocity` impulse. Direction range ±15°, power 3 to 10 m/s.

## PinCounter (pure)

```ts
new PinCounter(pinIds: string[], { maxTiltDeg = 45 })
startRoll()                        // clears knocked set and first hit, rolling = true
observeTilt(pinId, rotation: Quat) // counts if tilt > maxTilt; returns true if newly counted
enterPit(pinId)                    // counts; returns true if newly counted
recordBallContact(otherId)         // sets firstHit if it is a pin and none yet
endRoll() / reset()
count, knocked: ReadonlySet<string>, firstHit: string | null, rolling
tiltDegrees(q: Quat)               // angle between rotated +Y and world +Y
```

Every method ignores input while not rolling and ignores pins already counted (K4.3).

## KnockdownGame

Wires the world to the counter: `world.on('step')` calls `observeTilt` for each pin; `pit.on('enter')` calls `enterPit`; `ball.on('contact:start')` calls `recordBallContact(e.bodyB)`. Exposes `roll(aim)`, `resetPins()`, `advance(dt)`, `count`, `firstHitNumber`, `onChange(cb)`. No DOM. `main.ts` owns rendering and controls.

## Testing strategy

- Core (Vitest): contact start/end once per touch, payload orientation, opt-out emits nothing, zone pairs give zone events only, removed bodies emit nothing, unsubscribe, `remove()` and `dispose()` clear listeners.
- App, `PinCounter` unit tests: tilt threshold, pit, no double count, first hit, ignored while not rolling.
- App, integration with real physics: centered roll knocks ≥ 1 pin and reports a first hit; gutter roll knocks 0; reset restores all pins upright at start; no pin counted twice; same result at 30, 60 and 144 fps.
- Browser smoke: load, roll, count > 0, reset to 0 and upright, no errors.
