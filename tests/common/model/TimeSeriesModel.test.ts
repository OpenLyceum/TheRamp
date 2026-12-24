import { assert, disableAssert, enableAssert } from "scenerystack/assert";
import { describe, expect, it } from "vitest";
import { RampModel } from "../../../src/common/model/RampModel.js";
import { RAMP_OBJECTS } from "../../../src/common/model/RampObjectDescription.js";
import { MAX_RECORDING_TIME } from "../../../src/common/model/RampPhysicsConstants.js";
import { createInitialState } from "../../../src/common/model/RampPhysicsEngine.js";
import type { RampSnapshot } from "../../../src/common/model/RampSnapshot.js";
import { TimeSeriesModel } from "../../../src/common/model/TimeSeriesModel.js";
import { TheRampPreferencesModel } from "../../../src/preferences/TheRampPreferencesModel.js";

function createRecording() {
  let state: RampSnapshot = {
    ...createInitialState(),
    selectedObject: RAMP_OBJECTS[0]!,
    frictionless: false,
    savedStaticFriction: 0.3,
    savedKineticFriction: 0.3,
  };
  const series = new TimeSeriesModel({
    advancePhysics: (dt) => {
      state = { ...state, positionInSurface: state.positionInSurface + dt };
    },
    getStateSnapshot: () => state,
    setStateSnapshot: (snapshot) => {
      state = snapshot;
    },
    setupForcesOnly: () => {
      /* This client has no force outputs. */
    },
  });
  return { series, getState: () => state };
}

describe("TimeSeriesModel", () => {
  it("restores the initial state when rewound", () => {
    const { series, getState } = createRecording();
    const initial = getState();
    series.record();
    series.step(0.1);
    series.rewind();
    expect(getState()).toEqual(initial);
  });

  it("captures user inputs before the first physics step", () => {
    const preferences = new TheRampPreferencesModel();
    const model = new RampModel(preferences);
    model.globalPositionProperty.value = 12;
    model.massProperty.value = 50;
    model.timeSeriesModel.record();
    model.step(0.1);
    model.timeSeriesModel.rewind();
    expect(model.globalPositionProperty.value).toBe(12);
    expect(model.massProperty.value).toBe(50);
  });

  it("stops exactly at the recording limit", () => {
    const { series } = createRecording();
    series.record();
    series.step(MAX_RECORDING_TIME - 0.05);
    series.step(0.1);
    expect(series.recordTimeProperty.value).toBe(MAX_RECORDING_TIME);
    expect(series.isPlayingProperty.value).toBe(false);
  });

  it("applies the speed setting to recording as well as playback", () => {
    const { series, getState } = createRecording();
    const start = getState().positionInSurface;
    series.playbackSpeedProperty.value = 0.5;
    series.record();
    for (let i = 0; i < 20; i++) {
      series.step(0.1);
    }
    expect(series.recordTimeProperty.value).toBeCloseTo(1, 9);
    expect(getState().positionInSurface - start).toBeCloseTo(1, 9);
    series.rewind();
    series.playback();
    for (let i = 0; i < 10; i++) {
      series.step(0.1);
    }
    expect(series.playbackTimeProperty.value).toBeCloseTo(0.5, 9);
  });

  it("ignores the time cursor while nothing is recorded", () => {
    const { series } = createRecording();
    series.setPlaybackTime(1);
    expect(series.modeProperty.value).toBe("record");
    series.isPlayingProperty.value = true;
    series.step(0.1);
    expect(series.recordTimeProperty.value).toBeCloseTo(0.1, 9);
  });
});

it("validates the retained-time event under runtime assertions", () => {
  const { series } = createRecording();
  series.record();
  series.step(0.1);
  series.setPlaybackTime(0.05);
  const assertionsWereEnabled = !!assert;
  enableAssert();
  try {
    expect(() => series.record()).not.toThrow();
    expect(series.recordTimeProperty.value).toBe(0.05);
  } finally {
    if (!assertionsWereEnabled) {
      disableAssert();
    }
  }
});
