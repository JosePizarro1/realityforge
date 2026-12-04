# Devpost draft: RealityForge (Kiroween 2026, Skeleton Crew)

Draft only. Not submitted. Check every item in the checklist at the end before pasting.

## Tagline

Photograph a round object, turn it into a 3D ball in your browser, and drop it into physics experiences built on one small TypeScript core.

## Pitch

RealityForge is a skeleton for 3D experiences about real objects. One core package owns the physics:

- a Rapier world with a fixed 1/60 s step, so results do not depend on frame rate;
- sphere and box bodies;
- sensor zones and opt-in contact events;
- GLB normalization, so any model fits its collider.

The core reports facts only. Each app decides what they mean.

Two apps are built on it, and neither contains physics code:

- **Hoop Game**: an aim and power shot. The app owns the rule for a basket: a downward crossing of the ball center inside the rim, interpolated between physics steps.
- **Ramp Lab**: a ramp with tilt and friction. The app owns the stopwatch and compares each run with the previous one.

Two optional packages add the "real object" part, both local, with no backend and no keys:

- **`@realityforge/capture`** turns a photo of a round object on a plain background into an approximate GLB by revolving its silhouette.
- **`@realityforge/handoff`** carries that GLB from the Hoop Game to the Ramp Lab in the same browser tab. It is validated, size-limited and consumed once.

Demo flow: photo, then *Generate 3D*, then a basket, then *Open in Ramp Lab*. The same mesh appears and you compare two tilts.

## Impact for developers

- **A small, typed API you can read in one sitting.** `createWorld`, `addBody`, `addZone`, `advance(frameDt)` and `on(...)`, where each `on` returns an unsubscribe function. You never touch Rapier.
- **Appearance and collider are separate by design.** A different GLB, or a photo-generated one, never changes launches, scores or lab times. The tests check this.
- **Deterministic.** Running the same simulated time at 30, 60 or 120 fps gives identical results, which is tested in the core.
- **Proven outside the monorepo.** `npm run verify:quickstart` packs the three packages and installs the `.tgz` files into a clean temp folder, with no links into the repo. A minimal Vite and TypeScript app there builds, runs in Node, and runs in headless Chrome: a GLB ball drops and a zone reports its arrival.
- **Room to grow.** A fourth experience needs only `@realityforge/core`. The steering file lists the public API and the rule: missing capabilities go into the core as generic features, with tests first.
- **MIT** for the repository and each package.

## How Kiro was used (factual)

All code in the repository was written in Kiro. History: `e4e4807`, `3a447b9` and `bfc583b`. Later work is local and not yet committed (see the checklist).

**Specs.** Each feature has a spec in `.kiro/specs/` with numbered EARS requirements, a design and tasks:

| Spec | IDs | Scope |
|---|---|---|
| `realityforge/` | R1 to R6 | core, Hoop Game, Ramp Lab |
| `knockdown/` | K1 to K5 | contact events (kept in the core) and a bowling app that was later retired |
| `photo-capture/` | P1 to P6 | photo to GLB, export and import |
| `demo-handoff/` | H1 to H5 | one-origin demo, Open in Ramp Lab, layout |

- Test names cite the IDs, for example `K1.7 a removed body emits nothing, not even a late contact:end`.
- Tasks are marked done only after their verification ran. Unverified items are listed as such.

**Steering.** `.kiro/steering/architecture.md` sets the separation rules:
- The core holds no scores, timers or UI.
- Apps import only the packages, never Rapier or each other.
- Every core change needs a core test.

The steering decided where code went. The contact events needed by a bowling prototype (Knockdown, since retired) went into the core as a generic, opt-in feature, and they stay there. Photo capture went into a separate package, and the core did not change.

**Tests first, observed failing.**
- Contact events: 11 core tests were run before the implementation. 6 failed, and 5 passed only because they check that nothing is emitted.
- Capture: all 14 tests failed first.

**Regressions the checks caught:**
1. The Node tests passed but the browser smoke test failed: the default shot did not score. A body held inactive lost its impulse when released, because Rapier reports mass 0 right after re-enabling a body. This was fixed in the core, with regression tests in the core and the Hoop Game.
2. Photo capture smoke: 36/38. The exported GLB was saved under a temporary name, so the re-import showed the wrong name. It is now fixed (unique temp folder, original name, cleanup) and passes 38/38.
3. Demo suite smoke: 68/71. The tilt slider was 16 px tall on desktop and on a 390×844 phone. It now has a 36 px touch target and the check was kept as written. Result: 71/71.
4. The core hook's command piped into `tail`, which returned exit 0 on a forced test failure. The pipe was removed, and the same check now returns 1.

**Hook status.** `.kiro/hooks/test-core-on-save.json` runs `npm test -w @realityforge/core` on `PostFileSave` for `packages/core/`. Automatic firing has **not been observed**: agent and shell writes produced no hook output, and a human editor save has not been tested yet. The same suite runs in `npm test`. Details are in `docs/hook-evidence.md`.

**Prototype provenance.** Photo to 3D adapts an HTML prototype, `RealityForge_Demo.html`. It was created on 2026-12-02 in a ChatGPT/Codex conversation with the user, outside this repository and not in Kiro. The TypeScript adaptation and the integration were done with Kiro. The reused parts are listed in `NOTICE-prototype.md`.

**Current local status** (2026-12-03, two apps):

| Check | Status |
|---|---|
| `npm test` | 103 unit tests pass (33 core, 15 capture, 9 handoff, 32 Hoop Game, 14 Ramp Lab) |
| `npm run build` | passes (3 packages, 2 apps, `dist-demo/`) |
| HTTP check of `dist-demo/` | passes at `/` and under a subdirectory: exactly two app links, both 200; no Knockdown route |
| `npm run smoke` | **pending**: the full browser run times out at start since the visual polish (slow software rendering in headless Chrome). Do not claim it passes. |
| Published demo | not published yet; verify after hosting |

**Earlier results on 2026-12-03 19:15, before the polish and before Knockdown was retired:**

| Command | Result |
|---|---|
| `npm test` | 109 tests: 33 core, 15 capture, 9 handoff, 22 hoop, 10 lab, 20 knockdown |
| `npm run smoke` | 71/71 browser checks (before the visual polish) |
| `npm run verify:quickstart` | 16/16 checks |

The latest re-run is recorded in the README.

## Video storyboard (about 2:00)

Record the real app and the real terminal. No mockups, no staged output. Voice: first person, our team, short sentences. Captions: a few words, bottom of the frame. Record only after the `demo-polish` spec tasks are verified. Describe on-screen states (score feedback, miss, labels) by what the verified build really shows, not by the wording here.

Setup: `npm run demo`, open `http://127.0.0.1:4180/` (or the public playground URL once it exists). Have a round object photo ready. Set the tilt to 15° before the Lab step.

| Time | On screen | Voice (English) | Caption |
|---|---|---|---|
| 0:00 | Hoop Game. *Photo* with a round object, then *Generate 3D*. The model spins in the preview. | "This is a photo of our pumpkin. We press Generate. Now it's a 3D model, made in the browser." | Photo → 3D, no server |
| 0:15 | The pumpkin is the ball. *Launch* with the default values. The scored feedback appears and the HUD shows 1 shot, 1 point. | "We shoot it. First try, it goes in. The score counts it once." | Same sphere collider |
| 0:30 | Second shot aimed off. The miss state appears. HUD: 2 shots, 1 point. | "Miss one, and the game says so." | Score and miss |
| 0:40 | *Open in Ramp Lab*. The Lab loads with the same pumpkin and a line saying where it came from. | "Now we send the same object to the Ramp Lab. Same tab, nothing uploaded." | Same model, new app |
| 0:50 | Run at 15°, ball reaches the goal, time appears. Press 30°, run again. Both measured times are on screen. | "Fifteen degrees. Thirty degrees. Same piece. The Lab measures both and shows the gap." | 15° vs 30°, measured |
| 1:08 | Editor: `apps/hoop-game/` and `apps/ramp-lab/` side by side, each `package.json` importing `@realityforge/core`. | "Two separate apps. Both reuse the RealityForge simulation. Each one defines its own rules." | Two apps, one core |
| 1:20 | Terminal: `npm run verify:quickstart` passing in a clean temp folder. `examples/quickstart/` open. | "And here's a new project outside the repo. It installs the packages and runs." | Quickstart, separate project |
| 1:32 | Kiro: one spec line with its ID, the test that cites that ID, then that test running green. | "We built this with Kiro specs. Requirements have IDs. This test cites one. Here it runs." | Requirement → test |
| 1:45 | `.kiro/steering/architecture.md` rule, then the hook file. | "Steering keeps game rules out of the core. The hook runs the core tests; we fixed it so a failure really fails." | Steering + hook |
| 1:55 | README with the repo URL and the playground URL. | "The repo and the playground are linked below." | repo · playground |

Notes for the recording:
- Narrate only what is on screen. Cut any line the recording does not show.
- For the 1:32 trace, pick one requirement ID that already has a test citing it (for example `K1.7` in `packages/core/test/contacts.test.ts`) and run that test for real just before recording. Not every ID has a test named after it; do not say so.
- Hook: do not say it runs on its own. `docs/hook-evidence.md` records automatic firing as not observed. Change the line only if a new observation is recorded there.
- Prototype: do not say Kiro made the photo-to-3D idea or the HTML prototype. It was made outside Kiro (see "Prototype provenance"). If it comes up, say "we ported our prototype to TypeScript with Kiro."
- Knockdown was retired from the repo on 2026-12-03 (it remains in git history at commit `bfc583b`). Do not show or mention it as an app.
- Opening with the action is our own choice. The InteractionKit video (YouTube `FHMdbhIxMt4`, Devpost `kiro-interactionkit`, 2:52) starts with the problem and the template, narrates Kiro from about 0:58 to 1:52, and shows the apps at about 2:02 and 2:28. What we took from it: explain specs, steering and hooks through concrete actions.
- 2026 rules to check before upload: public YouTube video under 3 minutes; working playground URL; public repo with a license and the `/.kiro` folder; two separate apps.

<details>
<summary>Previous video script (superseded on 2026-12-03, kept for history)</summary>

Start with `npm run demo` and open `http://127.0.0.1:4180/`, or the public demo URL once there is one.

1. **0:00** Landing page. "RealityForge: photograph a real object, shoot it, then roll it down a ramp. The same core also runs a bowling game."
2. **0:15** Hoop Game: *Example photo*, then *Generate 3D*. The pumpkin spins in the preview and becomes the ball; point at the generation time and triangle count. Optionally, upload a blank photo to show the error and that the ball stays.
3. **0:40** *Launch*: it scores 1, and the rebounds add nothing. "The collider is still a sphere. The photo only changes the look."
4. **0:55** *Open in Ramp Lab*: the same pumpkin appears ("Ball from the Hoop Game"). Run at 15°, then at 30°; the comparison shows the second run is faster. "No server. The GLB moved inside this tab."
5. **1:20** Knockdown, with the sample ball: roll straight, pins fall, the count updates and the first pin hit is shown.
6. **1:35** In Kiro: a spec with IDs, a test named after an ID, the steering rule, and the hook with its exit-code fix. Show `npm run verify:quickstart` passing outside the monorepo.
7. **1:55** "One core, two optional packages, three apps."

</details>

## Checklist before submitting

- [x] Source repository, MIT license, instructions, and Kiro project files: https://github.com/JosePizarro1/realityforge
- [x] Browser demo entry point: https://josepizarro1.github.io/realityforge/
- [x] Two app directories: `apps/hoop-game` and `apps/ramp-lab`.
- [ ] Publish the demonstration video on YouTube with Public visibility. Keep it under three minutes.
- [ ] Submit on Devpost in Skeleton Crew with the demo, repository and public YouTube links, description, usage instructions, and Kiro write-up in English.
- Deadline: December 4, 2026 at 2:00 p.m. Pacific Time.
