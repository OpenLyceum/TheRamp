/**
 * TimeSeriesModel.ts
 *
 * Record/playback buffer for simulation state snapshots.
 */
import {
  BooleanProperty,
  DerivedProperty,
  Emitter,
  NumberProperty,
  StringUnionProperty,
  type TReadOnlyProperty,
} from "scenerystack/axon";
import { MAX_RECORDING_TIME } from "./RampPhysicsConstants.js";
import type { RampSnapshot } from "./RampSnapshot.js";

export type TimeSeriesMode = "record" | "playback";

/** What TimeSeriesModel needs from the physics owner (implemented by RampModel). */
export interface TimeSeriesClient {
  advancePhysics(dt: number): void;
  getStateSnapshot(): RampSnapshot;
  setStateSnapshot(state: RampSnapshot): void;
  setupForcesOnly(): void;
}

export class TimeSeriesModel {
  public readonly modeProperty = new StringUnionProperty<TimeSeriesMode>("record", {
    validValues: ["record", "playback"],
  });

  public readonly isPlayingProperty = new BooleanProperty(false);

  /** Simulation seconds per real second, while recording as well as during playback. */
  public readonly playbackSpeedProperty = new NumberProperty(1);

  public readonly recordTimeProperty = new NumberProperty(0);

  public readonly playbackTimeProperty = new NumberProperty(0);

  /** The time being shown: the end of the recording, or the playback cursor. */
  public readonly currentTimeProperty: TReadOnlyProperty<number> = new DerivedProperty(
    [this.modeProperty, this.recordTimeProperty, this.playbackTimeProperty],
    (mode, recordTime, playbackTime) => (mode === "record" ? recordTime : playbackTime),
  );

  /** False when recording from the current time has no room left (the user must clear or move back). */
  public readonly canRecordProperty: TReadOnlyProperty<boolean> = new DerivedProperty(
    [this.currentTimeProperty],
    (currentTime) => currentTime < MAX_RECORDING_TIME,
  );

  public readonly dataPointAddedEmitter = new Emitter<[number, RampSnapshot]>({
    parameters: [{ valueType: "number" }, { valueType: Object }],
  });

  public readonly clearedEmitter = new Emitter();

  /** The retained end time when recording abandons a playback branch. */
  public readonly truncatedEmitter = new Emitter<[number]>({
    parameters: [{ valueType: "number" }],
  });

  private readonly states: Array<{ time: number; state: RampSnapshot }> = [];

  private readonly client: TimeSeriesClient;

  public constructor(client: TimeSeriesClient) {
    this.client = client;
  }

  public step(dt: number): void {
    if (!this.isPlayingProperty.value) {
      // A paused recording shows the recorded forces, such as the one-step wall impact.
      if (this.modeProperty.value === "record") {
        this.client.setupForcesOnly();
      }
      return;
    }

    if (this.modeProperty.value === "record") {
      if (this.recordTimeProperty.value >= MAX_RECORDING_TIME) {
        this.isPlayingProperty.value = false;
        return;
      }
      if (this.states.length === 0) {
        this.states.push({ time: this.recordTimeProperty.value, state: this.client.getStateSnapshot() });
      }
      const recordDt = Math.min(
        dt * this.playbackSpeedProperty.value,
        MAX_RECORDING_TIME - this.recordTimeProperty.value,
      );
      this.client.advancePhysics(recordDt);
      this.recordTimeProperty.value = Math.min(this.recordTimeProperty.value + recordDt, MAX_RECORDING_TIME);
      const recordTime = this.recordTimeProperty.value;
      const snapshot = this.client.getStateSnapshot();
      this.states.push({ time: recordTime, state: snapshot });
      this.dataPointAddedEmitter.emit(recordTime, snapshot);
      if (recordTime >= MAX_RECORDING_TIME) {
        this.isPlayingProperty.value = false;
      }
    } else {
      const recordTime = this.recordTimeProperty.value;
      const playbackSpeed = this.playbackSpeedProperty.value;
      const playbackTime = this.playbackTimeProperty.value;
      this.playbackTimeProperty.value = Math.min(playbackTime + dt * playbackSpeed, recordTime);
      this.applyPlaybackState();
      if (this.playbackTimeProperty.value >= recordTime) {
        this.isPlayingProperty.value = false;
      }
    }
  }

  private applyPlaybackState(): void {
    const t = this.playbackTimeProperty.value;
    if (this.states.length === 0) {
      return;
    }

    let lo = 0;
    let hi = this.states.length - 1;
    let result = -1;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const entry = this.states[mid];
      if (entry && entry.time <= t) {
        result = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }

    if (result >= 0) {
      const entry = this.states[result];
      if (entry) {
        this.client.setStateSnapshot(entry.state);
      }
    }
  }

  public setPlaybackTime(t: number): void {
    if (this.states.length === 0) {
      return; // nothing recorded, so there is no time to move to
    }
    const clamped = Math.max(0, Math.min(t, this.recordTimeProperty.value));
    this.modeProperty.value = "playback";
    this.isPlayingProperty.value = false;
    this.playbackTimeProperty.value = clamped;
    this.applyPlaybackState();
  }

  /** Records from the current time, discarding anything later. Does nothing when there is no room left. */
  public record(): void {
    if (!this.canRecordProperty.value) {
      return;
    }
    if (this.modeProperty.value === "playback") {
      const playbackTime = this.playbackTimeProperty.value;
      while (this.states.length > 0) {
        const last = this.states[this.states.length - 1];
        if (last && last.time > playbackTime) {
          this.states.pop();
        } else {
          break;
        }
      }
      this.truncatedEmitter.emit(playbackTime);
      this.recordTimeProperty.value = playbackTime;
    }
    this.modeProperty.value = "record";
    this.isPlayingProperty.value = true;
  }

  public playback(): void {
    if (this.states.length === 0) {
      return;
    }
    if (this.playbackTimeProperty.value >= this.recordTimeProperty.value) {
      this.playbackTimeProperty.value = 0;
    }
    this.modeProperty.value = "playback";
    this.applyPlaybackState();
    this.isPlayingProperty.value = true;
  }

  public rewind(): void {
    this.playbackTimeProperty.value = 0;
    this.modeProperty.value = "playback";
    this.isPlayingProperty.value = false;
    this.applyPlaybackState();
  }

  /** Called when the user acts on the object: motion resumes, unless the recording is full. */
  public ensureRecordMode(): void {
    this.record();
  }

  public clear(): void {
    this.isPlayingProperty.value = false;
    this.modeProperty.value = "record";
    this.recordTimeProperty.value = 0;
    this.playbackTimeProperty.value = 0;
    this.states.length = 0;
    this.clearedEmitter.emit();
  }

  public reset(): void {
    this.clear();
    this.playbackSpeedProperty.reset();
  }
}
