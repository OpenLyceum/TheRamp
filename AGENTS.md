# AGENTS.md — The Ramp

Sim-specific context for AI assistants. General SceneryStack guidance: [OpenLyceum/.github/AGENTS.md](https://github.com/OpenLyceum/.github/blob/main/AGENTS.md).

## Project

SceneryStack reimplementation of PhET's Java *The Ramp* (forces on an inclined plane). Two screens mirroring the Java modules:

- **Introduction** (`src/intro/`) — Java `SimpleRampModule`
- **More Features** (`src/more-features/`) — Java `RampModule` (charts, record/playback, FBD, measuring tape)

Upstream Java ground truth: `../Baseline/TheRamp/java` (OpenLyceum/Baseline). Physics for educators: `doc/model.md`. Architecture: `doc/implementation-notes.md`.

## Key files

| Area | Location |
|---|---|
| Screens | `src/intro/IntroScreen.ts`, `src/more-features/MoreFeaturesScreen.ts` |
| Shared model | `src/common/model/RampModel.ts`, `RampPhysicsEngine.ts` (pure physics), `RampPhysicsConstants.ts`, `TimeSeriesModel.ts`, `RampEnergyModel.ts`, `RampForcesModel.ts` |
| Screen models | `src/intro/model/IntroModel.ts`, `src/more-features/model/MoreFeaturesModel.ts` |
| Shared view | `src/common/view/RampScreenView.ts`, `RampScreenSummaryContent.ts`, `RampKeyboardHelpContent.ts` |
| Screen views | `src/intro/view/IntroScreenView.ts`, `src/more-features/view/MoreFeaturesScreenView.ts` |
| Layout constants | `src/TheRampConstants.ts` |
| Colors / strings | `src/TheRampColors.ts`, `TheRampNamespace.ts`, `src/i18n/StringManager.ts` |
| Icons | `scripts/generate-icons.ts` |

## Model

`RampPhysicsEngine` is a **zero-dependency pure module** (runs under Node for `scripts/physics-check.ts`). The screen models wrap it with Properties for ramp angle, friction, applied force, record/playback, and energy bookkeeping.

| State / Property | Meaning |
|---|---|
| `surface` | `"ground"` \| `"ramp"` — current segment |
| `positionInSurface` / `velocity` | arc-length position and speed along current surface |
| `rampAngleProperty` | incline angle (radians) |
| `staticFriction` / `kineticFriction` | μₛ / μₖ |
| `appliedForceProperty` | user push/pull parallel to surface |
| `thermalEnergy` | friction heat accumulator ("Cool Ramp" resets without moving block) |

### Stepping & numerics

- Block moves on a composite **ground + ramp** surface; global position spans 0–21 m.
- Static friction holds until net parallel force exceeds μₛN; kinetic friction opposes motion at μₖN.
- Work–energy bookkeeping tracks applied, gravity, and friction work; total energy conserved when thermal is included.
- More Features adds time-series record/playback and chart sampling via `TimeSeriesModel`.

## Accessibility

Follows the shared [OpenLyceum accessibility convention](https://github.com/OpenLyceum/Baton/blob/main/ACCESSIBILITY.md).
`RampScreenView` registers `RampScreenSummaryContent` (live current-details derived from the
model) and sets an explicit `pdomOrder` via a wrapper `Node`. Keyboard drags are single-axis
`RichDragListener`s (Shift = smaller step): ramp surface and block (left/right), the free-body
diagram background (left/right push, More Features), the zero-PE line (up/down, More Features) and
the graph time cursor (left/right). `RampKeyboardHelpContent` documents each with the matching
`leftRight`/`upDown` key strings, plus the TimeControlNode's Alt+K. A11y strings live under the `a11y` key in
each locale JSON, nested per screen (`a11y.intro`, `a11y.moreFeatures`, shared `a11y.common`) via `StringManager.getA11yStrings()` (whole tree), `getIntroA11yStrings()`, `getMoreFeaturesA11yStrings()` and `getCommonA11yStrings()`.

## Compliance carve-outs

- `physics-check`: runs the 10 scenarios (26 checks) in `scripts/physics-check.ts` against `RampPhysicsEngine` under Node.
- `verify`: runs check, lint, `physics-check` and the build in one command.

## Design decisions

Deliberate departures from fleet conventions, kept here to explain them. No Baton check reads this section; exemptions a check needs stay under Compliance carve-outs.

- **`src/assets/`** holds bundled images/audio plus the `images.ts` manifest (extra root folder).
- **Domain clock:** `TimeSeriesModel` owns record/playback scrubbing instead of composing fleet-standard `TimeModel`.

## Testing

| Path | Purpose |
|---|---|
| `vitest.config.ts` | `happy-dom` environment, `setupFiles`, `execArgv: ["--expose-gc"]` |
| `tests/setup.ts` | Canvas / AudioContext mocks + `init({ name: "…" })` before SceneryStack imports |
| `tests/**/*.test.ts` | Model/physics unit tests — mirror `src/` under `tests/` |
| `tests/memory-leak.test.ts` | WeakRef + `forceGC` dispose regression (fleet pattern) |

Actual specs:

- `tests/common/model/RampPhysicsEngine.test.ts`, `RampModel.test.ts`, `TimeSeriesModel.test.ts`
- `tests/common/view/TimePlotNode.test.ts`, `freeBodyDiagramScaling.test.ts`
- `tests/memory-leak.test.ts`

Run `npm test`. CI runs the suite when a `test` script is present.

## Commands

`npm run verify` runs check, lint, the physics check, and the build. The other scripts are the fleet set in `.github/AGENTS.md`.

## Development notes

- After `npm run build`, the sim is installable offline via Workbox (`dist/manifest.webmanifest`).
