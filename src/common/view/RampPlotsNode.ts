/**
 * RampPlotsNode.ts
 *
 * Collapsible energy, work, and parallel-forces time-series plots.
 */

import type { BooleanProperty } from "scenerystack/axon";
import { VBox } from "scenerystack/scenery";
import { StringManager } from "../../i18n/StringManager.js";
import TheRampColors from "../../TheRampColors.js";
import { PLOT_ENERGY_RANGE, PLOT_FORCE_RANGE } from "../../TheRampConstants.js";
import type { RampModel } from "../model/RampModel.js";
import { getKineticEnergy, getPotentialEnergy, getTotalEnergy, getTotalWork } from "../model/RampPhysicsEngine.js";
import type { SeriesDescriptor } from "./SeriesDescriptor.js";
import { TimePlotNode } from "./TimePlotNode.js";

function createEnergySeries(model: RampModel): SeriesDescriptor[] {
  const energyStrings = StringManager.getInstance().getEnergyStrings();

  return [
    {
      labelStringProperty: energyStrings.kineticStringProperty,
      colorProperty: TheRampColors.kineticEnergyColorProperty,
      liveProperty: model.energy.kineticEnergyProperty,
      accessor: getKineticEnergy,
    },
    {
      labelStringProperty: energyStrings.potentialStringProperty,
      colorProperty: TheRampColors.potentialEnergyColorProperty,
      liveProperty: model.energy.potentialEnergyProperty,
      accessor: getPotentialEnergy,
    },
    {
      labelStringProperty: energyStrings.thermalStringProperty,
      colorProperty: TheRampColors.thermalEnergyColorProperty,
      liveProperty: model.energy.thermalEnergyProperty,
      accessor: (s) => s.thermalEnergy,
    },
    {
      labelStringProperty: energyStrings.totalStringProperty,
      colorProperty: TheRampColors.totalEnergyColorProperty,
      liveProperty: model.energy.totalEnergyProperty,
      accessor: getTotalEnergy,
    },
  ];
}

function createWorkSeries(model: RampModel): SeriesDescriptor[] {
  const workStrings = StringManager.getInstance().getWorkStrings();

  return [
    {
      labelStringProperty: workStrings.appliedStringProperty,
      colorProperty: TheRampColors.appliedWorkColorProperty,
      liveProperty: model.energy.appliedWorkProperty,
      accessor: (s) => s.appliedWork,
    },
    {
      labelStringProperty: workStrings.gravityStringProperty,
      colorProperty: TheRampColors.gravityWorkColorProperty,
      liveProperty: model.energy.gravityWorkProperty,
      accessor: (s) => s.gravityWork,
    },
    {
      labelStringProperty: workStrings.frictionStringProperty,
      colorProperty: TheRampColors.frictionWorkColorProperty,
      liveProperty: model.energy.frictiveWorkProperty,
      accessor: (s) => s.frictiveWork,
    },
    {
      labelStringProperty: workStrings.totalStringProperty,
      colorProperty: TheRampColors.totalWorkColorProperty,
      liveProperty: model.energy.totalWorkProperty,
      accessor: getTotalWork,
    },
  ];
}

function createParallelForceSeries(model: RampModel): SeriesDescriptor[] {
  const forceStrings = StringManager.getInstance().getForceStrings();

  return [
    {
      labelStringProperty: forceStrings.appliedStringProperty,
      colorProperty: TheRampColors.appliedForceColorProperty,
      liveProperty: model.forces.appliedParallelProperty,
      accessor: (s) => s.appliedParallel,
    },
    {
      labelStringProperty: forceStrings.frictionStringProperty,
      colorProperty: TheRampColors.frictionForceColorProperty,
      liveProperty: model.forces.frictionParallelProperty,
      accessor: (s) => s.frictionParallel,
    },
    {
      labelStringProperty: forceStrings.gravityStringProperty,
      colorProperty: TheRampColors.gravityForceColorProperty,
      liveProperty: model.forces.gravityParallelProperty,
      accessor: (s) => s.gravityParallel,
    },
    {
      labelStringProperty: forceStrings.wallStringProperty,
      colorProperty: TheRampColors.wallForceColorProperty,
      liveProperty: model.forces.wallParallelProperty,
      accessor: (s) => s.wallParallel,
    },
  ];
}

export class RampPlotsNode extends VBox {
  public constructor(
    model: RampModel,
    energyPlotExpandedProperty: BooleanProperty,
    workPlotExpandedProperty: BooleanProperty,
    forcePlotExpandedProperty: BooleanProperty,
    plotViewWidth?: number,
  ) {
    const energyStrings = StringManager.getInstance().getEnergyStrings();
    const workStrings = StringManager.getInstance().getWorkStrings();
    const forceStrings = StringManager.getInstance().getForceStrings();
    const a11yControls = StringManager.getInstance().getCommonA11yStrings().controls;
    const timeSeriesModel = model.timeSeriesModel;

    const accordionOptions = {
      fill: TheRampColors.panelBackgroundColorProperty,
      stroke: TheRampColors.panelBorderColorProperty,
    };

    const plotOptions = {
      accordionOptions,
      ...(plotViewWidth !== undefined ? { plotViewWidth } : {}),
    };

    const energyPlot = new TimePlotNode(
      energyStrings.titleStringProperty,
      createEnergySeries(model),
      PLOT_ENERGY_RANGE,
      timeSeriesModel,
      energyPlotExpandedProperty,
      {
        ...plotOptions,
        accessibleName: a11yControls.energyTimeGraphStringProperty,
        cursorAccessibleName: a11yControls.energyTimeCursorStringProperty,
      },
    );

    const workPlot = new TimePlotNode(
      workStrings.titleStringProperty,
      createWorkSeries(model),
      PLOT_ENERGY_RANGE,
      timeSeriesModel,
      workPlotExpandedProperty,
      {
        ...plotOptions,
        accessibleName: a11yControls.workTimeGraphStringProperty,
        cursorAccessibleName: a11yControls.workTimeCursorStringProperty,
      },
    );

    const forcePlot = new TimePlotNode(
      forceStrings.parallelTitleStringProperty,
      createParallelForceSeries(model),
      PLOT_FORCE_RANGE,
      timeSeriesModel,
      forcePlotExpandedProperty,
      {
        ...plotOptions,
        accessibleName: a11yControls.forceTimeGraphStringProperty,
        cursorAccessibleName: a11yControls.forceTimeCursorStringProperty,
      },
    );

    super({
      spacing: 2,
      align: "left",
      children: [energyPlot, workPlot, forcePlot],
    });
  }
}
