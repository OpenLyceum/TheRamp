# Implementation Notes - The Ramp

Developer-facing notes on the architecture. The physics itself is documented for educators in
[model.md](./model.md).

## Architecture Overview

The Ramp is a two-screen SceneryStack reimplementation of PhET's Java *The Ramp*. The code separates
into three layers:

```
src/common/model/
  ├─ RampPhysicsEngine.ts      pure physics — zero axon/scenery deps; runs under Node
  ├─ RampPhysicsConstants.ts   g, segment lengths, MAX_DT, overheat threshold (also zero-import)
  ├─ RampModel.ts              axon façade: Properties, input listeners, step/reset
  ├─ RampForcesModel.ts        grouped parallel/perpendicular force Properties
  ├─ RampEnergyModel.ts        KE, PE, thermal, work accumulators
  ├─ TimeSeriesModel.ts        record/playback buffers (More Features)
  ├─ VectorVisibilityModel.ts  FBD / component visibility toggles
  └─ RampObjectDescription.ts  preset objects (mass, μ_s, μ_k)

src/common/view/
  ├─ RampScreenView.ts         shared layout; RampScreenViewFeatures per screen
  ├─ RampSceneNode.ts          sky, ramp, block, force vectors, readouts
  ├─ RampControlPanel.ts       right column (feature-flagged controls)
  ├─ EnergyWorkBarChartsNode / RampPlotsNode / FreeBodyDiagramNode / …
  └─ RampKeyboardHelpContent.ts, RampScreenSummaryContent.ts

src/intro/                     Java SimpleRampModule
  ├─ IntroModel.ts             extends RampModel (identity only)
  ├─ IntroScreenView.ts        Intro feature flags
  └─ IntroScreen.ts

src/more-features/             Java RampModule
  ├─ MoreFeaturesModel.ts
  ├─ MoreFeaturesScreenView.ts
  └─ MoreFeaturesScreen.ts

src/preferences/               TheRampPreferencesModel, theRampQueryParameters
src/common/audio/              CollisionSoundPlayer (optional impact sounds)
```

Data flows Model → View through AXON `Property` objects; `RampPhysicsEngine` never imports axon or
scenery.

## Key design decisions

- **Pure engine + reactive façade.** All integration, friction, boundaries, and energy bookkeeping
  live in `RampPhysicsEngine` as pure functions on `RampPhysicsState`. `RampModel` mirrors state into
  Properties and wires user inputs; `stepPhysics(current, previousEnd, dt)` needs the unaltered
  previous end state for the ramp-lift work term.
- **Two propagation paths, one physics.** `scripts/physics-check.ts` runs 10 scenarios (26 checks)
  against the engine directly (static hold, break-away at 459/460 N, frictionless slide, invariant
  soak, collisions, surface handoff, clearHeat, large-dt frictionless wall collision, snapshot
  determinism). Keep engine and model in sync.
- **Force-only updates at rest.** Changing angle, applied force, mass, friction, or zero-point
  calls `setupForcesOnly()` without advancing time — matches Java static recomputation.
- **Options-driven views.** `RampScreenViewFeatures` selects Intro vs More Features panels (plots,
  record/playback, FBD, tape, zero-point line) without duplicating layout code.
- **Shared preferences.** `TheRampPreferencesModel` seeds initial angle, frictionless default, sound,
  and vector-component display on construction and Reset All.

## Model / view design

- `RampModel.advancePhysics(dt)` clamps dt to `MAX_DT` (0.2 s), calls `stepPhysics`, emits
  `collisionEmitter` for sound/visual feedback, and notifies `TimeSeriesModel`.
- `globalPositionProperty` maps the 1D slider to `{ surface, positionInSurface }` via
  `withGlobalPosition` / `getGlobalPosition`.
- `RampScreenView.reset()` restores accordion expansion, tape/zero-point visibility, and measuring-tape
  positions in addition to `model.reset()`. Measuring-tape units are a `DerivedProperty` over
  `StringManager.getInstance().getUnitStrings().metersStringProperty` so dynamic locale switches
  update the label without manual `link`/`set` wiring.
- Colors: all `ProfileColorProperty` instances in `src/TheRampColors.ts` (`the-ramp` namespace).
- Accessibility: `RampScreenView` registers `RampScreenSummaryContent` (live `currentDetailsContent`)
  and sets an explicit `pdomOrder` via a wrapper `Node` (including the free-body diagram and
  zero-PE line on More Features). In `FreeBodyDiagramNode`, the background owning the
  `RichDragListener` is focusable, named, and interactive-highlighted so keyboard pushes are
  reachable. Controls and graphics carry localized accessible names (`RampControlPanel`,
  `TheRampPreferencesNode`, `TimePlotNode` time cursor), and `RampKeyboardHelpContent` documents
  every single-axis keyboard drag (`leftRight` / `upDown`) plus `TimeControlNode`'s Alt+K.

## Disposal conventions

Most screen nodes live for the screen lifetime and are never disposed, while transient dialogs and
frequently updated charts follow strict leak-free patterns:

- `ConfirmDialog` (`showConfirmDialog`) disposes `dialog`, `content.disposeSubtree()`, and `title`
  in `hideCallback`, because `Dialog.dispose()` detaches content/title without disposing their
  string-Property-linked `Text` and button nodes.
- `BarChartAccordionBox` reuses its `dialogContent` and `legendTitle` across open/close cycles and
  disposes `legendDialog` in `hideCallback`.
- `BarChartNode` pools one `Rectangle` per bar entry and updates `setRect` / `visible` in place
  rather than calling `removeAllChildren()` and recreating nodes on every sample.

## Testing

`npm test` (vitest, requires Node ≥ 26 — see `.nvmrc`; TypeScript scripts run natively with `node`):

- `tests/common/model/RampPhysicsEngine.test.ts` — engine invariants and edge cases
- `tests/common/model/TimeSeriesModel.test.ts` — record/playback buffer behavior
- `tests/common/view/TimePlotNode.test.ts` — plot cursor and view behavior
- `tests/memory-leak.test.ts` — WeakRef/GC and listener-stability regression covering `IntroModel`,
  `MoreFeaturesModel`, `rampAngleProperty` disposal, shared `TheRampPreferencesModel`, and Reset All
- `scripts/physics-check.ts` — 10-scenario verification gate via `npm run physics-check` (part of `npm run verify`)

Additional verification harnesses:

- Architecture & dead-code checks: `npm run check:architecture` (dependency-cruiser),
  `npm run test:architecture` (`tests/architecture.node-test.ts`, `tests/biome-plugins.node-test.ts`),
  `npm run check:unused` (knip).
- Leak soaks (run by hand, not in CI): `npm run test:soak` runs `npm run test:soak:headless`
  (`tests/soak/headless.soak.ts` + `tests/helpers/headlessSoak.ts`) and `npm run test:soak:browser`
  (`tests/soak/browser.spec.ts`).
- Playwright fuzzing: `npm run test:fuzz` (`test:fuzz:quick`, `test:fuzz:long` via `tests/fuzz/fuzz.spec.ts`).

## Multi-screen simulations

Two screens share `RampModel` and `RampScreenView` with thin screen wrappers. Screen-specific
behavior is limited to feature flags and screen icons; see
[SceneryStackTemplate `doc/multi-screen.md`](https://github.com/OpenLyceum/SceneryStackTemplate/blob/main/doc/multi-screen.md)
if adding a third screen.
