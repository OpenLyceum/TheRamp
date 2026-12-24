# The Ramp — Model

See the [implementation notes](implementation-notes.md) for the physics engine and recording logic.

## Overview

Push a block along level ground and up an incline. **Introduction** opens
with the force plot expanded. **More Features** opens with the energy and work
bar charts expanded and the time plots collapsed, and adds mass and friction
controls, a free-body diagram, measuring tape, movable potential-energy
reference and record/playback controls. Both screens can collect 30 s of
motion. The object then stops until the recording is cleared or a time cursor
is moved back. Slow halves the speed of both recording and playback.

## Quantities and units

| Control | Range or setting | Initial value |
|---|---|---|
| Distance along the path | 0–6 m on ground, 6–21 m up the ramp | 16 m, or 10 m above the hinge along the incline |
| Inclination | 0–90° | 10° |
| Applied force | −1000 to 1000 N | 0 N |
| Mass slider | 15–500 kg | 100 kg file cabinet |
| Friction coefficient slider | 0–1.5, sets both coefficients | 0.3 |

Frictionless sets both coefficients to zero, and the slider shows 0 until it is
switched off. The lightest preset, the 15 kg dog, sets the bottom of the mass
range.

Holding an arrow key on the object adds 250 N every 0.2 s (50 N with Shift), up
to 1000 N. Releasing the key removes the push.

## When will the block slide?

Positive motion is rightward on the ground and uphill on the ramp. Take
θ = 0 on the ground and g = 9.8 m/s². The normal force is N = mg cos θ.
The applied push and gravity together give P = F − mg sin θ.

At rest friction cancels P up to a magnitude of max(μₛ, μₖ)N. Beyond that
limit the full limiting force opposes P for the first step. In motion,
f = −sign(v)μₖN. An end wall cancels any remaining force directed into it.
Acceleration is (P + f + F_wall)/m. With the initial cabinet, 459 N uphill
still leaves it at rest and 460 N sets it moving.

## Stepping and contact

Each step lasts at most 0.2 s. Semi-implicit Euler first updates velocity
by ah, then advances distance by the **new** velocity times h. Accelerations
below 10⁻⁷ m/s² in magnitude count as zero for this update. A reversal stops
at zero for a step, giving static friction another chance to hold.

Crossing the hinge carries excess distance onto the next segment. Passing
an outer end stops the block without rebound. Moving the position slider
places the block directly.

## How to read work and energy

Let K = mv²/2, U = mg(y − y₀) and Q be thermal energy, all in joules.
The work bars include initial offsets. At initialization the applied-work
bar starts at K + U, even before anyone pushes. After a physics step the
bars obey

- W_applied = K + U + Q
- W_gravity = −U and W_friction = −Q
- W_total = W_applied + W_gravity + W_friction = K.

With friction, applied work increases by F Δs plus the change in K + U between
the previous step's end and the current step's start, for instance when
raising the ramp or changing the mass of a moving object. Q is the remainder after subtracting K and U. Without
friction, the model adds impact kinetic energy to Q at a wall and reconstructs
applied work from the energy sum. Cool Ramp clears Q and resets the work
offsets without moving the block.

## Simplifications and assumptions

The object slides without rolling, tipping, drag or energy loss at the
hinge. Heat affects the display at 50,000 J but leaves friction unchanged.
The energy balance is imposed by construction, so agreement between bars
cannot independently establish numerical accuracy. While paused, changing
the geometry updates potential energy before the next work update.

## References

PhET Interactive Simulations, *The Ramp*. The [Java source snapshot](https://github.com/OpenLyceum/Baseline/tree/main/TheRamp/java)
contains the original modules and object presets.
