/**
 * RampSnapshot.ts
 *
 * One recorded moment: the physics state plus the settings that live outside the physics
 * engine (which object is selected, and whether friction is switched off). Playback needs
 * both, otherwise the picture and the controls contradict the physics being shown.
 */
import type { RampObjectDescription } from "./RampObjectDescription.js";
import type { RampPhysicsState } from "./RampPhysicsEngine.js";

export interface RampSnapshot extends RampPhysicsState {
  readonly selectedObject: RampObjectDescription;
  readonly frictionless: boolean;
  /** Coefficients to restore when Frictionless is switched off. */
  readonly savedStaticFriction: number;
  readonly savedKineticFriction: number;
}
