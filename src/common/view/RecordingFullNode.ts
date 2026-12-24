/**
 * RecordingFullNode.ts
 *
 * Message shown when the recording has no room left, with a button that clears it. Without it the
 * object simply stops responding once the time limit is reached.
 */
import { DerivedProperty, PatternStringProperty } from "scenerystack/axon";
import { RichText, VBox } from "scenerystack/scenery";
import { PhetFont } from "scenerystack/scenery-phet";
import { Panel, TextPushButton } from "scenerystack/sun";
import { Tandem } from "scenerystack/tandem";
import { StringManager } from "../../i18n/StringManager.js";
import TheRampColors from "../../TheRampColors.js";
import { MAX_RECORDING_TIME } from "../model/RampPhysicsConstants.js";
import type { TimeSeriesModel } from "../model/TimeSeriesModel.js";

const FONT = new PhetFont(13);
const LINE_WRAP = 185;

export class RecordingFullNode extends Panel {
  public constructor(timeSeriesModel: TimeSeriesModel, requestClear: () => void) {
    const messages = StringManager.getInstance().getMessageStrings();
    const messageStringProperty = new PatternStringProperty(messages.recordingFullPatternStringProperty, {
      seconds: MAX_RECORDING_TIME,
    });

    const message = new RichText(messageStringProperty, {
      font: FONT,
      fill: TheRampColors.textColorProperty,
      lineWrap: LINE_WRAP,
      tagName: "p",
      accessibleName: messageStringProperty,
    });

    const clearButton = new TextPushButton(messages.clearRecordingStringProperty, {
      font: FONT,
      maxWidth: LINE_WRAP,
      listener: requestClear,
      tandem: Tandem.OPT_OUT,
    });

    super(new VBox({ spacing: 6, children: [message, clearButton] }), {
      fill: TheRampColors.panelBackgroundColorProperty,
      stroke: TheRampColors.accentColorProperty,
      visibleProperty: new DerivedProperty(
        [timeSeriesModel.canRecordProperty, timeSeriesModel.isPlayingProperty],
        (canRecord, isPlaying) => !(canRecord || isPlaying),
      ),
    });

    timeSeriesModel.canRecordProperty.lazyLink((canRecord) => {
      if (!canRecord && timeSeriesModel.modeProperty.value === "record") {
        this.addAccessibleContextResponse(messageStringProperty);
      }
    });
  }
}
