/**
 * TimePlotNode.ts
 *
 * One collapsible time-series plot with live readouts, bamboo chart, and scrub cursor.
 */

import type { BooleanProperty, ReadOnlyProperty } from "scenerystack/axon";
import { DerivedProperty, PatternStringProperty } from "scenerystack/axon";
import { ChartRectangle, ChartTransform, GridLineSet, LinePlot, TickLabelSet, TickMarkSet } from "scenerystack/bamboo";
import { clamp, Range, toFixed, Vector2 } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import { Orientation } from "scenerystack/phet-core";
import { HBox, HStrut, Line, Node, RichDragListener, Text, VBox } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import type { AccordionBoxOptions } from "scenerystack/sun";
import { AccordionBox } from "scenerystack/sun";
import { Utterance } from "scenerystack/utterance-queue";
import { StringManager } from "../../i18n/StringManager.js";
import TheRampColors from "../../TheRampColors.js";
import { MAX_RECORDING_TIME } from "../model/RampPhysicsConstants.js";
import type { TimeSeriesModel } from "../model/TimeSeriesModel.js";
import type { SeriesDescriptor } from "./SeriesDescriptor.js";

const DEFAULT_CHART_VIEW_WIDTH = 480;
const CHART_VIEW_HEIGHT = 86;
const READOUT_COLUMN_WIDTH = 100;
const READOUT_FONT = new PhetFont(11);
const TITLE_FONT = new PhetFont(14);
/** Seconds between vertical grid lines */
const TIME_GRID_SPACING = 5;

export interface TimePlotNodeOptions {
  accordionOptions: Pick<AccordionBoxOptions, "fill" | "stroke">;
  /** Screen-reader name of the graph, distinct from the bar chart with the same title. */
  accessibleName: ReadOnlyProperty<string>;
  /** Screen-reader name of this graph's time cursor. */
  cursorAccessibleName: ReadOnlyProperty<string>;
  plotViewWidth?: number;
}

export class TimePlotNode extends AccordionBox {
  public constructor(
    titleStringProperty: ReadOnlyProperty<string>,
    series: readonly SeriesDescriptor[],
    yRange: Range,
    timeSeriesModel: TimeSeriesModel,
    expandedProperty: BooleanProperty,
    options: TimePlotNodeOptions,
  ) {
    const chartViewWidth = options.plotViewWidth ?? DEFAULT_CHART_VIEW_WIDTH;
    const chartTransform = new ChartTransform({
      viewWidth: chartViewWidth,
      viewHeight: CHART_VIEW_HEIGHT,
      modelXRange: new Range(0, MAX_RECORDING_TIME),
      modelYRange: yRange,
    });

    const chartRectangle = new ChartRectangle(chartTransform, {
      fill: TheRampColors.chartBackgroundColorProperty,
      stroke: TheRampColors.panelBorderColorProperty,
    });

    // GridLineSet takes the axis along which successive lines progress. Only the grid and the data
    // are clipped: the tick labels sit outside the chart rectangle.
    const clippedNode = new Node({
      clipArea: chartRectangle.getShape(),
      children: [
        new GridLineSet(chartTransform, Orientation.HORIZONTAL, TIME_GRID_SPACING, {
          stroke: TheRampColors.chartGridColorProperty,
        }),
        new GridLineSet(chartTransform, Orientation.VERTICAL, yRange.max / 2, {
          stroke: TheRampColors.chartGridColorProperty,
        }),
      ],
    });

    const chartNode = new Node({
      children: [
        chartRectangle,
        clippedNode,
        new TickMarkSet(chartTransform, Orientation.HORIZONTAL, 10, {
          edge: "min",
          stroke: TheRampColors.textColorProperty,
        }),
        new TickLabelSet(chartTransform, Orientation.HORIZONTAL, 10, {
          edge: "min",
          createLabel: (value) =>
            new Text(`${value}`, {
              font: READOUT_FONT,
              fill: TheRampColors.textColorProperty,
            }),
        }),
        new TickMarkSet(chartTransform, Orientation.VERTICAL, yRange.max, {
          edge: "min",
          origin: -yRange.max,
          stroke: TheRampColors.textColorProperty,
        }),
        new TickLabelSet(chartTransform, Orientation.VERTICAL, yRange.max, {
          edge: "min",
          origin: -yRange.max,
          createLabel: (value) =>
            new Text(`${value}`, {
              font: READOUT_FONT,
              fill: TheRampColors.textColorProperty,
            }),
        }),
      ],
    });

    const dataSets: Vector2[][] = series.map(() => []);
    const linePlots: LinePlot[] = [];
    for (let i = 0; i < series.length; i++) {
      const descriptor = series[i];
      const dataSet = dataSets[i];
      if (!(descriptor && dataSet)) {
        continue;
      }
      const plot = new LinePlot(chartTransform, dataSet, {
        stroke: descriptor.colorProperty,
        lineWidth: 1.5,
      });
      clippedNode.addChild(plot);
      linePlots.push(plot);
    }

    timeSeriesModel.dataPointAddedEmitter.addListener((time, state) => {
      for (let i = 0; i < series.length; i++) {
        const descriptor = series[i];
        const dataSet = dataSets[i];
        if (descriptor && dataSet) {
          dataSet.push(new Vector2(time, descriptor.accessor(state)));
        }
      }
      for (const plot of linePlots) {
        plot.update();
      }
    });

    timeSeriesModel.truncatedEmitter.addListener((time) => {
      for (const dataSet of dataSets) {
        while (dataSet.length > 0 && (dataSet[dataSet.length - 1]?.x ?? 0) > time) {
          dataSet.pop();
        }
      }
      for (const plot of linePlots) {
        plot.update();
      }
    });

    timeSeriesModel.clearedEmitter.addListener(() => {
      for (const dataSet of dataSets) {
        dataSet.length = 0;
      }
      for (const plot of linePlots) {
        plot.update();
      }
    });

    const a11y = StringManager.getInstance().getCommonA11yStrings();
    const cursorTimeStringProperty = new DerivedProperty([timeSeriesModel.currentTimeProperty], (time) =>
      toFixed(time, 1),
    );
    const cursorHelpStringProperty = new PatternStringProperty(a11y.controls.timeCursorHelpPatternStringProperty, {
      time: cursorTimeStringProperty,
      duration: new DerivedProperty([timeSeriesModel.recordTimeProperty], (time) => toFixed(time, 1)),
    });
    const cursorResponseStringProperty = new PatternStringProperty(a11y.responses.timeCursorPatternStringProperty, {
      time: cursorTimeStringProperty,
    });

    const cursorLine = new Line(0, 0, 0, CHART_VIEW_HEIGHT, {
      stroke: TheRampColors.accentColorProperty,
      lineWidth: 2,
      cursor: "ew-resize",
      tagName: "div",
      focusable: true,
      accessibleName: options.cursorAccessibleName,
      accessibleHelpText: cursorHelpStringProperty,
    });
    cursorLine.focusHighlight = Shape.bounds(cursorLine.localBounds.dilated(5));

    const updateCursorPosition = (time: number): void => {
      const x = chartTransform.modelToViewX(time);
      cursorLine.x = x;
    };
    timeSeriesModel.currentTimeProperty.link(updateCursorPosition);

    const cursorUtterance = new Utterance({ alert: cursorResponseStringProperty });

    const scrubToViewX = (x: number): void => {
      timeSeriesModel.setPlaybackTime(chartTransform.viewToModelX(clamp(x, 0, chartViewWidth)));
    };
    cursorLine.addInputListener(
      new RichDragListener({
        dragListenerOptions: {
          drag: (event) => {
            scrubToViewX(chartNode.globalToLocalPoint(event.pointer.point).x);
          },
        },
        keyboardDragListenerOptions: {
          keyboardDragDirection: "leftRight",
          dragDelta: 8,
          shiftDragDelta: 2,
          drag: (_event, listener) => {
            scrubToViewX(cursorLine.x + listener.modelDelta.x);
            cursorLine.addAccessibleContextResponse(cursorUtterance);
          },
        },
      }),
    );

    chartNode.addChild(cursorLine);

    const readoutRows = series.map((descriptor) => {
      const formattedValueProperty = new DerivedProperty([descriptor.liveProperty], (value) => toFixed(value, 0));

      return new HBox({
        spacing: 4,
        align: "center",
        children: [
          new Text(descriptor.labelStringProperty, {
            font: READOUT_FONT,
            fill: descriptor.colorProperty,
            maxWidth: 60,
          }),
          new Text(formattedValueProperty, {
            font: READOUT_FONT,
            fill: TheRampColors.textColorProperty,
          }),
        ],
      });
    });

    const readoutColumn = new VBox({
      spacing: 2,
      align: "left",
      // The strut keeps the chart in place as the readouts gain and lose digits.
      children: [...readoutRows, new HStrut(READOUT_COLUMN_WIDTH)],
    });

    const contentNode = new HBox({
      spacing: 6,
      align: "top",
      children: [readoutColumn, chartNode],
    });

    super(contentNode, {
      ...options.accordionOptions,
      accessibleName: options.accessibleName,
      titleNode: new Text(titleStringProperty, {
        font: TITLE_FONT,
        fill: TheRampColors.textColorProperty,
      }),
      expandedProperty,
      // Collapsed plots show only the title bar (Java minimized state), not the full chart width.
      useExpandedBoundsWhenCollapsed: false,
      useContentWidthWhenCollapsed: false,
      titleAlignX: "left",
      buttonYMargin: 2,
      titleYMargin: 2,
      cornerRadius: 7,
    });
  }
}
