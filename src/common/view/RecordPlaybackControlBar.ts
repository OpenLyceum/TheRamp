/**
 * RecordPlaybackControlBar.ts
 *
 * Record / playback / rewind controls for the More Features screen, in two rows so that they fit
 * between the time graphs and the control panel.
 */
import { DerivedProperty, EnumerationProperty } from "scenerystack/axon";
import { HBox, VBox } from "scenerystack/scenery";
import { EraserButton, RestartButton, TimeControlNode, TimeSpeed } from "scenerystack/scenery-phet";
import { Tandem } from "scenerystack/tandem";
import { StringManager } from "../../i18n/StringManager.js";
import type { TimeSeriesModel } from "../model/TimeSeriesModel.js";
import { PlaybackButton } from "./PlaybackButton.js";
import { RecordButton } from "./RecordButton.js";

const TRANSPORT_BUTTON_RADIUS = 18;
const TRANSPORT_SPACING = 10;

const SPEED_VALUE = new Map<TimeSpeed, number>([
  [TimeSpeed.SLOW, 0.5],
  [TimeSpeed.NORMAL, 1],
]);

function valueToSpeed(value: number): TimeSpeed {
  return value <= 0.75 ? TimeSpeed.SLOW : TimeSpeed.NORMAL;
}

export class RecordPlaybackControlBar extends VBox {
  public constructor(timeSeriesModel: TimeSeriesModel, requestClear: () => void) {
    const timeControls = StringManager.getInstance().getTimeControlStrings();

    // Play resumes whichever mode is active, so it is unavailable once that mode has reached its end.
    const playPauseEnabledProperty = new DerivedProperty(
      [
        timeSeriesModel.isPlayingProperty,
        timeSeriesModel.modeProperty,
        timeSeriesModel.canRecordProperty,
        timeSeriesModel.playbackTimeProperty,
        timeSeriesModel.recordTimeProperty,
      ],
      (isPlaying, mode, canRecord, playbackTime, recordTime) =>
        isPlaying || (mode === "record" ? canRecord : playbackTime < recordTime),
    );

    const playbackEnabledProperty = new DerivedProperty(
      [timeSeriesModel.recordTimeProperty],
      (recordTime) => recordTime > 0,
    );

    const rewindEnabledProperty = new DerivedProperty(
      [timeSeriesModel.modeProperty, timeSeriesModel.recordTimeProperty],
      (mode, recordTime) => mode === "playback" || recordTime > 0,
    );

    const recordButton = new RecordButton({
      radius: TRANSPORT_BUTTON_RADIUS,
      listener: () => {
        timeSeriesModel.record();
      },
      enabledProperty: timeSeriesModel.canRecordProperty,
      accessibleName: timeControls.recordStringProperty,
    });

    const playbackButton = new PlaybackButton({
      radius: TRANSPORT_BUTTON_RADIUS,
      listener: () => {
        timeSeriesModel.playback();
      },
      enabledProperty: playbackEnabledProperty,
      accessibleName: timeControls.playbackStringProperty,
    });

    const timeSpeedProperty = new EnumerationProperty(valueToSpeed(timeSeriesModel.playbackSpeedProperty.value));
    timeSpeedProperty.link((speed) => {
      timeSeriesModel.playbackSpeedProperty.value = SPEED_VALUE.get(speed) ?? 1;
    });
    timeSeriesModel.playbackSpeedProperty.link((value) => {
      timeSpeedProperty.value = valueToSpeed(value);
    });

    const timeControlNode = new TimeControlNode(timeSeriesModel.isPlayingProperty, {
      timeSpeedProperty,
      timeSpeeds: [TimeSpeed.SLOW, TimeSpeed.NORMAL],
      flowBoxSpacing: 16,
      playPauseStepButtonOptions: {
        includeStepForwardButton: false,
        playPauseStepXSpacing: TRANSPORT_SPACING,
        playPauseButtonOptions: { radius: TRANSPORT_BUTTON_RADIUS, enabledProperty: playPauseEnabledProperty },
      },
      tandem: Tandem.OPT_OUT,
    });

    const rewindButton = new RestartButton({
      radius: TRANSPORT_BUTTON_RADIUS,
      listener: () => {
        timeSeriesModel.rewind();
      },
      enabledProperty: rewindEnabledProperty,
      accessibleName: timeControls.rewindStringProperty,
    });

    const eraserButton = new EraserButton({
      listener: requestClear,
      accessibleName: timeControls.clearStringProperty,
    });

    const recordingRow = new HBox({
      spacing: TRANSPORT_SPACING,
      align: "center",
      children: [recordButton, playbackButton, rewindButton, eraserButton],
    });

    super({
      spacing: TRANSPORT_SPACING,
      align: "center",
      children: [recordingRow, timeControlNode],
      isDisposable: false,
    });
  }
}
