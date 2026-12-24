# The Ramp — Implementation Notes

The [model](model.md) explains the force signs and the work offsets.

## Architecture

`IntroModel` and `MoreFeaturesModel` share `RampModel`. The screen views
configure `RampScreenView` through `RampScreenViewFeatures`. Plot expansion
and the presence of the recording bar are independent. Both screens use
`TimeSeriesModel` and `RampPlotsNode`.

`src/common/model/RampPhysicsEngine.ts` operates on plain `RampPhysicsState`
snapshots. `RampModel` translates between snapshots and the controls, then
publishes results through `RampForcesModel` and `RampEnergyModel`.
`RampPhysicsConstants.ts` holds integration and geometry constants.
`src/TheRampConstants.ts` defines the slider ranges.

## Key design decisions

- `RampModel.step` caps elapsed time before handing it to the recorder.
  `advancePhysics` passes both current inputs and the last completed state
  to `stepPhysics`. Replacing the latter during a paused edit loses the
  energy difference that user edits (ramp lift, mass) add to applied work. `setupForcesOnly` refreshes
  forces, acceleration and instantaneous energies while preserving accumulated work.
- Guard bulk property writes with `writeWithoutListeners`. Otherwise writing the
  global slider position can reassign the surface at the hinge. Direct
  placement at 6 m selects ground. Motion transfers only on crossing.
- At an impact the engine recomputes the stopped forces, then replaces
  `wallParallel` with Δp/Δt for display. `netParallel` and acceleration
  retain the post-stop values. Use `collisionEmitter` for impact feedback.
- While frictionless, selecting an object changes the saved coefficients.
  Turning friction back on restores those values.
- A user's object selection starts recording from the model listener. Reset and
  playback write the object with listeners silenced, so they never do.
- `freeBodyDiagramScaling.ts` scales the diagram to the largest force other than
  the wall force and gives small forces a minimum length. Its arrows therefore
  compare forces within one diagram, not between objects. The arrows on the
  object keep a fixed scale.
- The control panel has room for one open force section, so opening either
  closes the other.

## Scrubbing and accessibility

`TimeSeriesModel` saves the initial state immediately before the first
advance, shortens the last step to the recording limit and restores the
last snapshot at or before the cursor. A `RampSnapshot` adds the selected object
and the Frictionless setting to the physics state. Forces are not recomputed
while a recorded state is paused on screen, which keeps the impact force visible.
`canRecordProperty` turns false at the limit, and `RecordingFullNode` then
explains why the object has stopped. Resuming recording removes later
snapshots and emits `truncatedEmitter` so plots discard the same interval.

Left and right move the ramp, block and plot cursor. The focusable
background of `FreeBodyDiagramNode` also accepts horizontal pushes.
`ZeroPointPeLineNode` uses up and down. View reset restores accordion
states and measuring tools separately from the model.

## Testing

`scripts/physics-check.ts` exercises breakaway, the work balance, both
walls, hinge crossings, cooling, a large-step frictionless impact and
deterministic continuation from a snapshot. `RampPhysicsEngine.test.ts`
checks force signs and sliding. `TimeSeriesModel.test.ts` covers initial
inputs, rewind, speed, an empty recording and the recording limit.
`RampModel.test.ts` covers reset, restored settings, the keyboard push and mass
edits in motion. `TimePlotNode.test.ts` checks the grid, the tick labels and that
recording after rewind removes the abandoned graph samples.
`freeBodyDiagramScaling.test.ts` checks that every arrow fits the diagram.
