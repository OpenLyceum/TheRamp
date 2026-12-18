/**
 * ZeroPointPeLineNode.ts
 *
 * Draggable dashed horizontal line marking the PE = 0 height (More Features).
 */

import type { BooleanProperty } from "scenerystack/axon";
import { clamp } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import type { ModelViewTransform2 } from "scenerystack/phetcommon";
import { Line, Node, RichDragListener, Text } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import { StringManager } from "../../i18n/StringManager.js";
import TheRampColors from "../../TheRampColors.js";
import type { RampModel } from "../model/RampModel.js";

const LINE_X_MIN = 20;
const LINE_X_MAX = 600;

export class ZeroPointPeLineNode extends Node {
  public constructor(
    model: RampModel,
    modelViewTransform: ModelViewTransform2,
    zeroPointVisibleProperty: BooleanProperty,
  ) {
    super({ visibleProperty: zeroPointVisibleProperty });

    const line = new Line(LINE_X_MIN, 0, LINE_X_MAX, 0, {
      stroke: TheRampColors.potentialEnergyColorProperty,
      lineDash: [10, 6],
      lineWidth: 2,
      cursor: "ns-resize",
      tagName: "div",
      focusable: true,
      accessibleName: StringManager.getInstance().getReadoutStrings().zeroPointPeStringProperty,
    });
    line.focusHighlight = Shape.bounds(line.localBounds.dilated(5));

    const label = new Text(StringManager.getInstance().getReadoutStrings().zeroPointPeStringProperty, {
      font: new PhetFont(14),
      fill: TheRampColors.potentialEnergyColorProperty,
      maxWidth: 80,
    });

    const updatePositions = (zeroPointY: number): void => {
      const viewY = modelViewTransform.modelToViewY(zeroPointY);
      line.y = viewY;
      label.right = LINE_X_MAX;
      label.centerY = viewY;
    };

    model.zeroPointYProperty.link(updatePositions);

    line.addInputListener(
      new RichDragListener({
        transform: modelViewTransform,
        dragListenerOptions: {
          drag: (event) => {
            const parentPoint = this.globalToParentPoint(event.pointer.point);
            model.zeroPointYProperty.value = clamp(modelViewTransform.viewToModelY(parentPoint.y), -2, 12);
          },
        },
        keyboardDragListenerOptions: {
          keyboardDragDirection: "upDown",
          dragSpeed: 40,
          shiftDragSpeed: 15,
          drag: (_event, listener) => {
            model.zeroPointYProperty.value = clamp(model.zeroPointYProperty.value + listener.modelDelta.y, -2, 12);
          },
        },
      }),
    );

    this.addChild(line);
    this.addChild(label);
  }
}
