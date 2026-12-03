# Knockdown: Requirements

Knockdown is the third RealityForge experience: a bowling lane with 10 pins. It needs one new generic capability in `@realityforge/core` (contact events between bodies), then a separate app (`apps/knockdown`, package `@realityforge/knockdown`) that owns every bowling rule.

## Scope

In scope: contact events in the core, the Knockdown app, its tests, root wiring (build, dev, smoke), README.
Out of scope: frames and bowling scoring (strikes, spares, 10-frame games), spin, pin models from GLB, sound.

## Glossary

- **Contact**: two non-sensor bodies touching. A contact starts on the first step they touch and ends on the first step they stop touching.
- **Reporting body**: a body created with `reportContacts: true`.
- **Roll**: one ball launch, from pressing Roll until the next "Reset pins".
- **Knocked-down pin**: a pin that tilted more than 45 degrees from upright or entered the pit zone during the current roll.
- **Pit**: a zone behind the last row of pins.

## Requirements

### K1. Contact events in the core (generic, no game rules)
User story: as a developer I program what happens when an object touches another object, without touching Rapier.

- K1.1 WHEN a body is added with `reportContacts: true` THEN the core SHALL report contacts between that body and any other body. A contact SHALL be reported when at least one of the two bodies is a reporting body.
- K1.2 WHEN a reported contact starts THEN the world SHALL emit `contact:start { bodyA, bodyB, time }` exactly once; WHEN it ends, `contact:end` exactly once. `bodyA` and `bodyB` are body ids; `time` is the simulated time of the step.
- K1.3 WHEN a reported contact starts or ends THEN each of the two bodies SHALL emit the same event through `body.on('contact:start' | 'contact:end', fn)`, with `bodyA` set to that body's id and `bodyB` to the other body's id.
- K1.4 IF neither body of a pair is a reporting body THEN the core SHALL emit no contact event for that pair.
- K1.5 WHEN a body overlaps a zone THEN the core SHALL emit only zone events (R2.1), never contact events, even for a reporting body.
- K1.6 Every contact subscription SHALL return an unsubscribe function. `body.remove()` SHALL clear the body's contact subscriptions and `world.dispose()` SHALL clear all of them.
- K1.7 WHEN a body has been removed THEN the core SHALL NOT emit contact events that involve it.
- K1.8 The core SHALL NOT contain pin, scoring or bowling rules.
- K1.9 Existing core, hoop-game and ramp-lab tests SHALL keep passing.

### K2. Lane, pins and ball
- K2.1 The app SHALL build a fixed box lane, 10 dynamic box pins in the standard triangle (head pin nearest the bowler, rows of 1, 2, 3 and 4), and a dynamic ball with a sphere collider.
- K2.2 The ball appearance SHALL be the sample GLB (`@realityforge/core/assets/sample-ball.glb`) normalized to the collider diameter. The GLB SHALL NOT change the physics.
- K2.3 A pit zone SHALL sit behind the last row of pins.
- K2.4 The app SHALL use only the public API of `@realityforge/core` and SHALL NOT import Rapier or another app.

### K3. Controls
- K3.1 The UI SHALL provide a direction control, a power control, a Roll button and a "Reset pins" button.
- K3.2 WHEN Roll is pressed in the ready state THEN the ball SHALL be launched along the chosen direction with the chosen speed and a new roll SHALL start. Roll SHALL be disabled until "Reset pins".
- K3.3 WHEN "Reset pins" is pressed THEN all 10 pins SHALL return upright to their start positions with zero velocity, the ball SHALL return to its start, the knocked-down count SHALL return to 0 and the app SHALL be ready to roll.

### K4. Counting pins
- K4.1 WHILE a roll is active, WHEN a pin's up axis tilts more than 45 degrees from world up THEN the pin SHALL count as knocked down.
- K4.2 WHILE a roll is active, WHEN a pin enters the pit zone THEN the pin SHALL count as knocked down.
- K4.3 A pin SHALL count at most once per roll, whichever rule fires first and however many times it fires.
- K4.4 The UI SHALL show the number of pins knocked down in the current roll and update it while the pins fall.
- K4.5 WHEN the ball's first contact with a pin starts during a roll THEN the app SHALL record and show that pin's number. Later contacts SHALL NOT change it.
- K4.6 Counting, pin rules and UI SHALL live in the app. The counting rules SHALL be a pure class (`PinCounter`) with no physics or DOM.
- K4.7 The simulation SHALL be driven by `world.advance(frameDt)`. The count and first hit SHALL be the same at 30, 60 and 144 frames per second for the same simulated time.

### K5. Delivery
- K5.1 The root `build` script SHALL build Knockdown; `npm run dev:knock` SHALL start it on port 5175.
- K5.2 `scripts/smoke.mjs` SHALL check that Knockdown loads, a roll knocks down at least one pin, reset restores the pins, and no browser errors occur.
- K5.3 The README SHALL list Knockdown and document the contact events API.
- K5.4 `npm test`, `npm run build` and `npm run smoke` SHALL exit 0.

## Acceptance order (verification order)
1. Core contact events pass their tests and old tests still pass. (K1)
2. A straight roll knocks down pins with real physics; a gutter roll knocks down none. (K2, K4)
3. Reset, single count per pin, frame-rate independence. (K3, K4.3, K4.7)
4. Root wiring, smoke test, README. (K5)
