import { describe, expect, it } from "vitest";
import { RampModel } from "../../../src/common/model/RampModel.js";
import { RAMP_OBJECTS, type RampObjectDescription } from "../../../src/common/model/RampObjectDescription.js";
import { MAX_RECORDING_TIME } from "../../../src/common/model/RampPhysicsConstants.js";
import { TheRampPreferencesModel } from "../../../src/preferences/TheRampPreferencesModel.js";
import { KEY_PUSH_FORCE_STEP, KEY_PUSH_INTERVAL_MS } from "../../../src/TheRampConstants.js";

const DT = 1 / 60;

const createModel = (): RampModel => new RampModel(new TheRampPreferencesModel());

const run = (model: RampModel, seconds: number): void => {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    model.step(DT);
  }
};

const objectNamed = (nameKey: RampObjectDescription["nameKey"]): RampObjectDescription => {
  const object = RAMP_OBJECTS.find((candidate) => candidate.nameKey === nameKey);
  if (!object) {
    throw new Error(`no object ${nameKey}`);
  }
  return object;
};

describe("reset", () => {
  it.each(RAMP_OBJECTS.map((object) => [object.nameKey, object] as const))("is paused at 0 s from %s", (_, object) => {
    const model = createModel();
    model.selectedObjectProperty.value = object;
    run(model, 0.5);
    model.reset();
    run(model, 0.3);
    expect(model.timeSeriesModel.isPlayingProperty.value).toBe(false);
    expect(model.timeSeriesModel.recordTimeProperty.value).toBe(0);
    expect(model.selectedObjectProperty.value.nameKey).toBe("fileCabinet");
    expect(model.massProperty.value).toBe(100);
    expect(model.kineticFrictionProperty.value).toBe(0.3);
  });

  it("restores the default friction after a friction edit followed by Frictionless", () => {
    const model = createModel();
    model.staticFrictionProperty.value = 1;
    model.kineticFrictionProperty.value = 1;
    model.frictionlessProperty.value = true;
    model.reset();
    expect(model.frictionlessProperty.value).toBe(false);
    expect(model.staticFrictionProperty.value).toBe(0.3);
    expect(model.kineticFrictionProperty.value).toBe(0.3);

    // The coefficients remembered by Frictionless are back to their defaults too.
    model.frictionlessProperty.value = true;
    model.frictionlessProperty.value = false;
    expect(model.kineticFrictionProperty.value).toBe(0.3);
  });
});

describe("recording and playback", () => {
  it("starts recording when the user selects an object", () => {
    const model = createModel();
    model.selectedObjectProperty.value = objectNamed("crate");
    expect(model.timeSeriesModel.isPlayingProperty.value).toBe(true);
    expect(model.massProperty.value).toBe(300);
  });

  it("restores the object that was recorded, without starting a new recording", () => {
    const model = createModel();
    model.timeSeriesModel.record();
    run(model, 1);
    model.selectedObjectProperty.value = objectNamed("crate");
    run(model, 1);
    model.timeSeriesModel.setPlaybackTime(0.5);
    expect(model.selectedObjectProperty.value.nameKey).toBe("fileCabinet");
    expect(model.massProperty.value).toBe(100);
    expect(model.timeSeriesModel.modeProperty.value).toBe("playback");
    expect(model.timeSeriesModel.isPlayingProperty.value).toBe(false);
    model.timeSeriesModel.setPlaybackTime(1.5);
    expect(model.selectedObjectProperty.value.nameKey).toBe("crate");
  });

  it("restores the Frictionless setting and the coefficients it hides", () => {
    const model = createModel();
    model.timeSeriesModel.record();
    run(model, 1);
    model.frictionlessProperty.value = true;
    run(model, 1);
    model.timeSeriesModel.setPlaybackTime(0.5);
    expect(model.frictionlessProperty.value).toBe(false);
    expect(model.kineticFrictionProperty.value).toBe(0.3);
    model.timeSeriesModel.setPlaybackTime(1.5);
    expect(model.frictionlessProperty.value).toBe(true);
    expect(model.kineticFrictionProperty.value).toBe(0);
    model.frictionlessProperty.value = false;
    expect(model.kineticFrictionProperty.value).toBe(0.3);
  });

  it("keeps the recorded impact force on display while paused at the collision", () => {
    const model = createModel();
    model.frictionlessProperty.value = true;
    model.timeSeriesModel.record();
    let impactTime = -1;
    let impactForce = 0;
    model.collisionEmitter.addListener(() => {
      if (impactTime < 0) {
        impactTime = model.timeSeriesModel.recordTimeProperty.value + DT;
        impactForce = model.forces.wallParallelProperty.value;
      }
    });
    run(model, 10);
    expect(impactForce).toBeGreaterThan(1000);
    model.timeSeriesModel.setPlaybackTime(impactTime + DT / 2);
    expect(model.forces.wallParallelProperty.value).toBe(impactForce);
    run(model, 0.5);
    expect(model.forces.wallParallelProperty.value).toBe(impactForce);
  });

  it("ignores pushes once full, and records again from an earlier cursor time", () => {
    const model = createModel();
    model.timeSeriesModel.record();
    run(model, MAX_RECORDING_TIME + 1);
    expect(model.timeSeriesModel.canRecordProperty.value).toBe(false);
    model.timeSeriesModel.ensureRecordMode();
    expect(model.timeSeriesModel.isPlayingProperty.value).toBe(false);

    model.timeSeriesModel.setPlaybackTime(10);
    expect(model.timeSeriesModel.canRecordProperty.value).toBe(true);
    model.timeSeriesModel.record();
    run(model, 1);
    expect(model.timeSeriesModel.recordTimeProperty.value).toBeCloseTo(11, 6);
  });
});

describe("keyboard push", () => {
  it.each([
    ["uphill", 1],
    ["downhill", -1],
  ])("moves the default object %s while the key is held", (_, direction) => {
    const model = createModel();
    const start = model.globalPositionProperty.value;
    model.timeSeriesModel.ensureRecordMode();
    for (let held = 0; held < 1500; held += KEY_PUSH_INTERVAL_MS) {
      model.pushBy(direction * KEY_PUSH_FORCE_STEP);
      run(model, KEY_PUSH_INTERVAL_MS / 1000);
    }
    expect((model.globalPositionProperty.value - start) * direction).toBeGreaterThan(0.5);
    expect(Math.abs(model.appliedForceProperty.value)).toBe(1000);
  });
});

describe("changing the mass of a moving object", () => {
  it.each([500, 20])("adds no heat of its own (100 kg to %d kg)", (mass) => {
    const model = createModel();
    model.rampAngleProperty.value = Math.PI / 6;
    model.timeSeriesModel.record();
    run(model, 1);
    const heatBefore = model.energy.thermalEnergyProperty.value;
    const positionBefore = model.globalPositionProperty.value;
    model.massProperty.value = mass;
    model.step(DT);

    const distance = Math.abs(model.globalPositionProperty.value - positionBefore);
    const frictionHeat = Math.abs(model.forces.frictionParallelProperty.value) * distance;
    const heating = model.energy.thermalEnergyProperty.value - heatBefore;
    expect(distance).toBeGreaterThan(0);
    // Semi-implicit Euler leaves an error of order dt in the energy remainder.
    expect(Math.abs(heating - frictionHeat)).toBeLessThan(0.15 * frictionHeat);
    expect(model.energy.totalEnergyProperty.value).toBeCloseTo(model.energy.appliedWorkProperty.value, 6);
  });
});
