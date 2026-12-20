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
  potential-energy difference used for ramp lift. `setupForcesOnly` refreshes
  forces, acceleration and instantaneous energies while preserving accumulated work.
- Guard bulk property writes with `isWritingState`. Otherwise writing the
  global slider position can reassign the surface at the hinge. Direct
  placement at 6 m selects ground. Motion transfers only on crossing.
- At an impact the engine recomputes the stopped forces, then replaces
  `wallParallel` with Δp/Δt for display. `netParallel` and acceleration
  retain the post-stop values. Use `collisionEmitter` for impact feedback.
- While frictionless, selecting an object changes the saved coefficients.
  Turning friction back on restores those values. The mass slider adapter
  clamps the displayed value for the dog. Read `massProperty` for physics.

## Scrubbing and accessibility

`TimeSeriesModel` saves the initial state immediately before the first
advance, shortens the last step to the recording limit and restores the
last snapshot at or before the cursor. Resuming recording removes later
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
inputs, rewind and the recording limit. `TimePlotNode.test.ts` checks that
recording after rewind removes the abandoned graph samples.
