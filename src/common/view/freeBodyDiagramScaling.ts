/**
 * freeBodyDiagramScaling.ts
 *
 * Converts force vectors (newtons, y up) into free-body-diagram arrows (pixels, y down) that always
 * fit the diagram: the 15 kg dog and the 300 kg crate differ by a factor of 20 in weight.
 */
import { clamp, Vector2 } from "scenerystack/dot";
import { FBD_MAX_ARROW_LENGTH, FBD_MIN_ARROW_LENGTH } from "../../TheRampConstants.js";
import type { ForceId } from "./ForceVectorSetNode.js";

/** Forces below this are rounding error and get no arrow, N */
const NEGLIGIBLE_FORCE = 0.01;

/**
 * Scales to the largest force, and draws every other nonzero force at least FBD_MIN_ARROW_LENGTH
 * long. The wall force does not set the scale: its one-step impact spike would shrink all the other
 * arrows for a single frame. It is cut off at the maximum length instead.
 */
export function toFreeBodyDiagramArrows(forces: Record<ForceId, Vector2>): Record<ForceId, Vector2> {
  const { applied, gravity, normal, friction, wall, total } = forces;
  const largest = Math.max(...[applied, gravity, normal, friction, total].map((force) => force.magnitude));
  const scale = largest > 0 ? FBD_MAX_ARROW_LENGTH / largest : 0;

  const toArrow = (force: Vector2): Vector2 => {
    if (force.magnitude < NEGLIGIBLE_FORCE) {
      return Vector2.ZERO;
    }
    const length = clamp(force.magnitude * scale, FBD_MIN_ARROW_LENGTH, FBD_MAX_ARROW_LENGTH);
    return new Vector2(force.x, -force.y).withMagnitude(length);
  };

  return {
    applied: toArrow(applied),
    gravity: toArrow(gravity),
    normal: toArrow(normal),
    friction: toArrow(friction),
    wall: toArrow(wall),
    total: toArrow(total),
  };
}
