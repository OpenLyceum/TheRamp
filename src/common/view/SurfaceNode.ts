/**
 * SurfaceNode.ts
 *
 * Ground line and rotatable ramp board with angle drag interaction.
 */
import { DerivedProperty } from "scenerystack/axon";
import { clamp } from "scenerystack/dot";
import { Color, Line, Node, Rectangle, RichDragListener } from "scenerystack/scenery";
import { StringManager } from "../../i18n/StringManager.js";
import TheRampColors from "../../TheRampColors.js";
import {
  ANGLE_RANGE,
  MODEL_VIEW_SCALE,
  RAMP_BOARD_THICKNESS,
  RAMP_LENGTH,
  WORLD_VIEW_ORIGIN,
} from "../../TheRampConstants.js";
import type { RampModel } from "../model/RampModel.js";
import { OVERHEAT_THERMAL_ENERGY } from "../model/RampPhysicsConstants.js";
import { BarrierNode } from "./BarrierNode.js";

/** Crisp ground walking surface from the left wall to the ramp hinge. */
export class GroundSurfaceNode extends Node {
  public constructor() {
    super();

    this.addChild(
      new Line(44, WORLD_VIEW_ORIGIN.y, WORLD_VIEW_ORIGIN.x, WORLD_VIEW_ORIGIN.y, {
        lineWidth: 3,
        stroke: TheRampColors.rampSurfaceColorProperty,
      }),
    );
  }
}

/** Rotatable ramp board with heat glow and top-wall barrier. */
export class RampSurfaceNode extends Node {
  public constructor(model: RampModel) {
    super();

    this.translation = WORLD_VIEW_ORIGIN;

    const heatFillProperty = new DerivedProperty(
      [
        model.energy.thermalEnergyProperty,
        TheRampColors.rampSurfaceColorProperty,
        TheRampColors.rampSurfaceHotColorProperty,
      ],
      (thermal, cold, hot) => Color.interpolateRGBA(cold, hot, clamp(thermal / OVERHEAT_THERMAL_ENERGY, 0, 1)),
    );

    // The board's TOP edge lies on the model surface line (y = 0); its thickness
    // extends downward into the supporting wedge. This keeps the walking surface
    // the block rides on continuous with the ground line at the hinge — drawing
    // the board on top of the surface line instead left a board-thickness step
    // (the "kink") at the base of the ramp.
    const boardLength = RAMP_LENGTH * MODEL_VIEW_SCALE;
    const board = new Rectangle(0, 0, boardLength, RAMP_BOARD_THICKNESS, {
      lineWidth: 1,
      cursor: "pointer",
      fill: heatFillProperty,
      stroke: TheRampColors.panelBorderColorProperty,
      tagName: "div",
      focusable: true,
      accessibleName: StringManager.getInstance().getCommonA11yStrings().controls.rampSurfaceStringProperty,
    });

    const topBarrier = new BarrierNode();
    topBarrier.right = boardLength;
    topBarrier.bottom = 0;
    board.addChild(topBarrier);

    board.addInputListener(
      new RichDragListener({
        dragListenerOptions: {
          drag: (event) => {
            const parentPoint = this.globalToParentPoint(event.pointer.point);
            const dx = parentPoint.x - WORLD_VIEW_ORIGIN.x;
            const dy = WORLD_VIEW_ORIGIN.y - parentPoint.y;
            model.rampAngleProperty.value = clamp(Math.atan2(dy, Math.max(dx, 1e-6)), ANGLE_RANGE.min, ANGLE_RANGE.max);
          },
        },
        keyboardDragListenerOptions: {
          keyboardDragDirection: "leftRight",
          dragDelta: 0.02,
          shiftDragDelta: 0.005,
          drag: (_event, listener) => {
            model.rampAngleProperty.value = clamp(
              model.rampAngleProperty.value + listener.modelDelta.x,
              ANGLE_RANGE.min,
              ANGLE_RANGE.max,
            );
          },
        },
      }),
    );

    this.addChild(board);

    model.rampAngleProperty.link((angle) => {
      this.rotation = -angle;
    });
  }
}
