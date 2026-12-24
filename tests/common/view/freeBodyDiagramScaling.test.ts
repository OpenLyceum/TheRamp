import { Vector2 } from "scenerystack/dot";
import { describe, expect, it } from "vitest";
import { toFreeBodyDiagramArrows } from "../../../src/common/view/freeBodyDiagramScaling.js";
import { FBD_MAX_ARROW_LENGTH, FBD_MIN_ARROW_LENGTH, FBD_SIZE } from "../../../src/TheRampConstants.js";

const forcesOn = (weight: number, friction: number, wall = 0) => ({
  applied: Vector2.ZERO,
  gravity: new Vector2(0, -weight),
  normal: new Vector2(0, weight),
  friction: new Vector2(friction, 0),
  wall: new Vector2(wall, 0),
  total: Vector2.ZERO,
});

describe("toFreeBodyDiagramArrows", () => {
  it("keeps the crate's 2940 N weight inside the diagram", () => {
    const { gravity } = toFreeBodyDiagramArrows(forcesOn(2940, 500));
    expect(gravity.magnitude).toBeCloseTo(FBD_MAX_ARROW_LENGTH, 9);
    expect(gravity.magnitude).toBeLessThan(FBD_SIZE / 2);
    expect(gravity.y).toBeGreaterThan(0); // down, in view coordinates
  });

  it("draws the dog's small friction force, and nothing for a zero force", () => {
    const { friction, applied, total } = toFreeBodyDiagramArrows(forcesOn(147, 14.5));
    expect(friction.magnitude).toBeGreaterThanOrEqual(FBD_MIN_ARROW_LENGTH);
    expect(applied.magnitude).toBe(0);
    expect(total.magnitude).toBe(0);
  });

  it("cuts off an impact spike without shrinking the other arrows", () => {
    const { wall, gravity } = toFreeBodyDiagramArrows(forcesOn(980, 0, 58_260));
    expect(wall.magnitude).toBeCloseTo(FBD_MAX_ARROW_LENGTH, 9);
    expect(gravity.magnitude).toBeCloseTo(FBD_MAX_ARROW_LENGTH, 9);
  });
});
