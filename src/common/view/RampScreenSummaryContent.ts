/**
 * RampScreenSummaryContent.ts
 *
 * The accessible screen summary (SceneryStack Interactive Description) shared by
 * both Ramp screens. It describes the play area and controls, gives an
 * interaction hint, and — crucially — exposes a LIVE "current details" paragraph
 * derived from the model so a screen-reader user can re-read the situation
 * (object, place, motion, ramp angle, forces, energy) at any time.
 *
 * Follows the OpenLyceum accessibility convention; see ../../../Baton/ACCESSIBILITY.md
 * and the canonical SceneryStackTemplate/SimScreenSummaryContent.ts.
 */

import { DerivedProperty } from "scenerystack/axon";
import { roundSymmetric, toFixed } from "scenerystack/dot";
import { StringUtils } from "scenerystack/phetcommon";
import { ScreenSummaryContent } from "scenerystack/sim";
import { StringManager } from "../../i18n/StringManager.js";
import type { RampModel } from "../model/RampModel.js";
import { GROUND_LENGTH } from "../model/RampPhysicsConstants.js";

/** The `screenSummary` strings of one screen's `a11y.<screenKey>` group. */
export type RampScreenSummaryStrings = ReturnType<StringManager["getIntroA11yStrings"]>["screenSummary"];

export class RampScreenSummaryContent extends ScreenSummaryContent {
  public constructor(model: RampModel, screenSummary: RampScreenSummaryStrings) {
    const stringManager = StringManager.getInstance();
    const a11y = stringManager.getCommonA11yStrings();
    const objectStrings = stringManager.getObjectStrings();

    // Map each object's nameKey to its localized name StringProperty so the
    // current-details paragraph can name the selected object.
    const nameProperties = {
      fileCabinet: objectStrings.fileCabinetStringProperty,
      refrigerator: objectStrings.refrigeratorStringProperty,
      piano: objectStrings.pianoStringProperty,
      crate: objectStrings.crateStringProperty,
      sleepyDog: objectStrings.sleepyDogStringProperty,
    };

    const details = a11y.currentDetails;
    const { forces, energy } = model;

    // Live snapshot. Numbers are rounded so the text only changes when a
    // meaningful (readable) value changes rather than on every animation frame.
    const currentDetailsProperty = DerivedProperty.deriveAny(
      [
        ...Object.values(details),
        ...Object.values(nameProperties),
        model.selectedObjectProperty,
        model.surfaceProperty,
        model.positionInSurfaceProperty,
        model.velocityProperty,
        model.rampAngleProperty,
        forces.appliedParallelProperty,
        forces.gravityParallelProperty,
        forces.frictionParallelProperty,
        forces.wallParallelProperty,
        forces.netParallelProperty,
        energy.kineticEnergyProperty,
        energy.potentialEnergyProperty,
        energy.thermalEnergyProperty,
      ],
      () => {
        const onRamp = model.surfaceProperty.value === "ramp";
        const position = model.positionInSurfaceProperty.value;
        const place = StringUtils.fillIn(
          onRamp ? details.onRampStringProperty.value : details.onGroundStringProperty.value,
          {
            object: nameProperties[model.selectedObjectProperty.value.nameKey].value,
            distance: toFixed(onRamp ? position : GROUND_LENGTH - position, 1),
            angle: roundSymmetric((model.rampAngleProperty.value * 180) / Math.PI),
          },
        );

        const velocity = model.velocityProperty.value;
        const speed = toFixed(Math.abs(velocity), 1);
        const [forward, backward] = onRamp
          ? [details.movingUpRampStringProperty, details.movingDownRampStringProperty]
          : [details.movingRightStringProperty, details.movingLeftStringProperty];
        const motion =
          Number(speed) === 0
            ? details.atRestStringProperty.value
            : StringUtils.fillIn(velocity > 0 ? forward.value : backward.value, { speed });

        const forceText = StringUtils.fillIn(details.forcesStringProperty.value, {
          applied: roundSymmetric(forces.appliedParallelProperty.value),
          gravity: roundSymmetric(forces.gravityParallelProperty.value),
          friction: roundSymmetric(forces.frictionParallelProperty.value),
          wall: roundSymmetric(forces.wallParallelProperty.value),
          net: roundSymmetric(forces.netParallelProperty.value),
        });
        const energyText = StringUtils.fillIn(details.energyStringProperty.value, {
          kinetic: roundSymmetric(energy.kineticEnergyProperty.value),
          potential: roundSymmetric(energy.potentialEnergyProperty.value),
          thermal: roundSymmetric(energy.thermalEnergyProperty.value),
        });
        return `${place} ${motion} ${forceText} ${energyText}`;
      },
    );

    super({
      playAreaContent: screenSummary.playAreaStringProperty,
      controlAreaContent: screenSummary.controlAreaStringProperty,
      currentDetailsContent: currentDetailsProperty,
      interactionHintContent: screenSummary.interactionHintStringProperty,
    });
  }
}
