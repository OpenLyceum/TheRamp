/**
 * TheRampConstants.ts
 *
 * View-layer constants for The Ramp. Physics constants live in
 * common/model/RampPhysicsConstants.ts (zero-import file) and are re-exported
 * here for convenience.
 */
import { Range, Vector2 } from "scenerystack/dot";
import TheRampNamespace from "./TheRampNamespace.js";

export * from "./common/model/RampPhysicsConstants.js";

/** Ramp angle control range, radians */
export const ANGLE_RANGE = new Range(0, Math.PI / 2);

/** Global block position range, m (0 = ground left wall, 21 = ramp top) */
export const POSITION_RANGE = new Range(0, 21);

/** Applied force control range, N */
export const APPLIED_FORCE_RANGE = new Range(-1000, 1000);

/** Coefficient-of-friction slider range (sets both mu_s and mu_k); 0 is what Frictionless shows */
export const FRICTION_RANGE = new Range(0, 1.5);

/** Mass slider range, kg (More Features screen); starts at the lightest object, the 15 kg dog */
export const MASS_RANGE = new Range(15, 500);

/** Model-view scale, view px per model meter */
export const MODEL_VIEW_SCALE = 26;

/** Visual thickness of the ramp board, px */
export const RAMP_BOARD_THICKNESS = 12;

/** View position of the model origin (the ramp hinge / base) */
export const WORLD_VIEW_ORIGIN = new Vector2(200, 390);

/** World force-arrow scale, px per N */
export const FORCE_ARROW_SCALE = 0.06;

/** Free-body-diagram panel size, px */
export const FBD_SIZE = 200;

/** Length of the largest free-body-diagram arrow, px; leaves room for its label inside FBD_SIZE / 2 */
export const FBD_MAX_ARROW_LENGTH = 70;

/** Length of the shortest free-body-diagram arrow drawn for a nonzero force, px */
export const FBD_MIN_ARROW_LENGTH = 12;

/** Block drag: applied newtons per pixel of horizontal drag */
export const APPLIED_FORCE_PER_PIXEL = 1 / 1.2;

/** FBD drag: applied newtons per pixel of horizontal drag */
export const FBD_FORCE_PER_PIXEL = 20;

/**
 * Keyboard push on the object: a held arrow key adds this much force every interval, up to the
 * limits of APPLIED_FORCE_RANGE. Shift is the fine step.
 */
export const KEY_PUSH_FORCE_STEP = 250;
export const KEY_PUSH_SHIFT_FORCE_STEP = 50;
export const KEY_PUSH_INTERVAL_MS = 200;

/**
 * Keyboard push from the free-body diagram: view-pixel drag delta an arrow-key press stands in for,
 * so a held arrow applies the same force a pointer drag of that many pixels would. Shift is the
 * fine step.
 */
export const FORCE_KEY_DRAG_DELTA_PX = 40;
export const FORCE_KEY_SHIFT_DRAG_DELTA_PX = 10;

/** Bar chart scale, px per J */
export const ENERGY_BAR_SCALE = 0.005;

/** Y range of the energy and work time plots, J */
export const PLOT_ENERGY_RANGE = new Range(-30000, 30000);

/** Y range of the parallel-forces time plot, N */
export const PLOT_FORCE_RANGE = new Range(-1000, 1000);

/** Margin between screen-view edge and content, px */
export const SCREEN_VIEW_MARGIN = 10;

TheRampNamespace.register("TheRampConstants", {
  ANGLE_RANGE,
  POSITION_RANGE,
  APPLIED_FORCE_RANGE,
  FRICTION_RANGE,
  MASS_RANGE,
  MODEL_VIEW_SCALE,
  RAMP_BOARD_THICKNESS,
  WORLD_VIEW_ORIGIN,
  FORCE_ARROW_SCALE,
  FBD_SIZE,
  FBD_MAX_ARROW_LENGTH,
  FBD_MIN_ARROW_LENGTH,
  APPLIED_FORCE_PER_PIXEL,
  FBD_FORCE_PER_PIXEL,
  KEY_PUSH_FORCE_STEP,
  KEY_PUSH_SHIFT_FORCE_STEP,
  KEY_PUSH_INTERVAL_MS,
  FORCE_KEY_DRAG_DELTA_PX,
  FORCE_KEY_SHIFT_DRAG_DELTA_PX,
  ENERGY_BAR_SCALE,
  PLOT_ENERGY_RANGE,
  PLOT_FORCE_RANGE,
  SCREEN_VIEW_MARGIN,
});
