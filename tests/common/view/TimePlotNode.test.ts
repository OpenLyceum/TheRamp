import { BooleanProperty, NumberProperty, StringProperty } from "scenerystack/axon";
import { GridLineSet, LinePlot, TickLabelSet } from "scenerystack/bamboo";
import { Range } from "scenerystack/dot";
import type { Node } from "scenerystack/scenery";
import { expect, it } from "vitest";
import { RAMP_OBJECTS } from "../../../src/common/model/RampObjectDescription.js";
import { createInitialState } from "../../../src/common/model/RampPhysicsEngine.js";
import type { RampSnapshot } from "../../../src/common/model/RampSnapshot.js";
import { TimeSeriesModel } from "../../../src/common/model/TimeSeriesModel.js";
import { TimePlotNode } from "../../../src/common/view/TimePlotNode.js";
import Colors from "../../../src/TheRampColors.js";

const Y_RANGE = new Range(-30000, 30000);

function createPlot() {
  let state: RampSnapshot = {
    ...createInitialState(),
    selectedObject: RAMP_OBJECTS[0]!,
    frictionless: false,
    savedStaticFriction: 0.3,
    savedKineticFriction: 0.3,
  };
  const t = new TimeSeriesModel({
    advancePhysics: (dt) => {
      state = { ...state, positionInSurface: state.positionInSurface + dt };
    },
    getStateSnapshot: () => state,
    setStateSnapshot: (s) => {
      state = s;
    },
    setupForcesOnly: () => {
      // This fixture has no display force state.
    },
  });
  const node = new TimePlotNode(
    new StringProperty("position"),
    [
      {
        labelStringProperty: new StringProperty("x"),
        colorProperty: Colors.textColorProperty,
        liveProperty: new NumberProperty(0),
        accessor: (s) => s.positionInSurface,
      },
    ],
    Y_RANGE,
    t,
    new BooleanProperty(true),
    {
      accordionOptions: { fill: "white", stroke: "black" },
      accessibleName: new StringProperty("position graph"),
      cursorAccessibleName: new StringProperty("position cursor"),
    },
  );
  return { t, node };
}

function findAll<T extends Node>(root: Node, type: abstract new (...args: never[]) => T): T[] {
  return [...(root instanceof type ? [root] : []), ...root.children.flatMap((child) => findAll(child, type))];
}

it("draws a sparse grid with labels outside the clipped plot area", () => {
  const { node } = createPlot();
  const lineCounts = findAll(node, GridLineSet).map((grid) => grid.shape?.subpaths.length);
  // 0 to 30 s in steps of 5, and -30000 to 30000 J in steps of 15000.
  expect(lineCounts).toEqual([7, 5]);

  const labelSets = findAll(node, TickLabelSet);
  expect(labelSets.map((set) => set.children.length)).toEqual([4, 3]);
  for (const set of labelSets) {
    for (let ancestor: Node | null = set; ancestor; ancestor = ancestor.parents[0] ?? null) {
      expect(ancestor.clipArea).toBeNull();
    }
  }
});

it("rerecording after rewind removes abandoned future graph data", () => {
  const { t, node } = createPlot();
  const plots = findAll(node, LinePlot);
  t.record();
  for (let i = 0; i < 10; i++) {
    t.step(0.1);
  }
  t.setPlaybackTime(0.2);
  t.record();
  t.step(0.1);
  const times = plots[0]!.dataSet.map((p) => p!.x);
  expect(times.length).toBeGreaterThan(0);
  expect(times.every((x) => x <= t.recordTimeProperty.value + 1e-10)).toBe(true);
});
