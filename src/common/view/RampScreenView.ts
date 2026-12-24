import type { RampScreenViewFeatures } from "./RampScreenViewFeatures.js";

export type { RampScreenViewFeatures } from "./RampScreenViewFeatures.js";

/**
 * RampScreenView.ts
 *
 * Base ScreenView for both Ramp screens: world scene, collision audio, controls, Reset All.
 */
import { BooleanProperty, DerivedProperty, Property } from "scenerystack/axon";
import { roundSymmetric, Vector2 } from "scenerystack/dot";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import { Node } from "scenerystack/scenery";
import { MeasuringTapeNode, type MeasuringTapeUnits, ResetAllButton } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { Utterance } from "scenerystack/utterance-queue";
import { StringManager } from "../../i18n/StringManager.js";
import TheRampColors from "../../TheRampColors.js";
import { MODEL_VIEW_SCALE, SCREEN_VIEW_MARGIN } from "../../TheRampConstants.js";
import { CollisionSoundPlayer } from "../audio/CollisionSoundPlayer.js";
import { SynthesizedSounds } from "../audio/synthesizeSoundClip.js";
import type { RampModel } from "../model/RampModel.js";
import { FLAT_RESET_ALL_BUTTON_OPTIONS } from "../TheRampButtonOptions.js";
import { showConfirmDialog } from "./ConfirmDialog.js";
import { EnergyWorkBarChartsNode } from "./EnergyWorkBarChartsNode.js";
import { FreeBodyDiagramNode } from "./FreeBodyDiagramNode.js";
import { GoPauseClearPanel } from "./GoPauseClearPanel.js";
import { OverheatNode } from "./OverheatNode.js";
import { RampControlPanel } from "./RampControlPanel.js";
import { RampPlotsNode } from "./RampPlotsNode.js";
import { RampSceneNode } from "./RampSceneNode.js";
import { RampScreenSummaryContent, type RampScreenSummaryStrings } from "./RampScreenSummaryContent.js";
import { RecordingFullNode } from "./RecordingFullNode.js";
import { RecordPlaybackControlBar } from "./RecordPlaybackControlBar.js";
import { ZeroPointPeLineNode } from "./ZeroPointPeLineNode.js";

export type RampScreenViewOptions = ScreenViewOptions;

export class RampScreenView extends ScreenView {
  protected readonly sceneNode: RampSceneNode;
  protected readonly controlPanel: RampControlPanel;
  protected readonly goPauseClearPanel: GoPauseClearPanel | null;
  protected readonly plotsNode: RampPlotsNode;
  protected readonly energyWorkBarChartsNode: EnergyWorkBarChartsNode;
  protected readonly energyBarsExpandedProperty: BooleanProperty;
  protected readonly workBarsExpandedProperty: BooleanProperty;
  protected readonly energyPlotExpandedProperty: BooleanProperty;
  protected readonly workPlotExpandedProperty: BooleanProperty;
  protected readonly forcePlotExpandedProperty: BooleanProperty;
  protected readonly measuringTapeVisibleProperty: BooleanProperty;
  protected readonly zeroPointVisibleProperty: BooleanProperty;
  private readonly measuringTape: MeasuringTapeNode | null = null;

  public constructor(
    model: RampModel,
    screenSummary: RampScreenSummaryStrings,
    features: RampScreenViewFeatures = {},
    providedOptions?: RampScreenViewOptions,
  ) {
    // Register the accessible screen summary (Interactive Description). The summary text
    // comes from the screen's own `a11y.<screenKey>` group; current details are derived
    // live from the model.
    const options = optionize<RampScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      {
        screenSummaryContent: new RampScreenSummaryContent(model, screenSummary),
      },
      providedOptions,
    );
    super(options);

    this.energyBarsExpandedProperty = new BooleanProperty(features.energyBarsExpanded ?? false);
    this.workBarsExpandedProperty = new BooleanProperty(features.workBarsExpanded ?? false);
    this.energyPlotExpandedProperty = new BooleanProperty(features.energyPlotExpanded ?? false);
    this.workPlotExpandedProperty = new BooleanProperty(features.workPlotExpanded ?? false);
    this.forcePlotExpandedProperty = new BooleanProperty(features.forcePlotExpanded ?? true);
    this.measuringTapeVisibleProperty = new BooleanProperty(false);
    this.zeroPointVisibleProperty = new BooleanProperty(false);
    this.sceneNode = new RampSceneNode(model, this.visibleBoundsProperty);
    this.addChild(this.sceneNode);

    let zeroPointPeLineNode: ZeroPointPeLineNode | null = null;
    if (features.hasZeroPointControl) {
      zeroPointPeLineNode = new ZeroPointPeLineNode(
        model,
        this.sceneNode.modelViewTransform,
        this.zeroPointVisibleProperty,
      );
      this.addChild(zeroPointPeLineNode);
    }

    let freeBodyDiagramNode: FreeBodyDiagramNode | null = null;
    if (features.hasFreeBodyDiagram) {
      freeBodyDiagramNode = new FreeBodyDiagramNode(model);
      freeBodyDiagramNode.left = SCREEN_VIEW_MARGIN;
      freeBodyDiagramNode.top = SCREEN_VIEW_MARGIN;
      this.addChild(freeBodyDiagramNode);
    }

    const coolSound = SynthesizedSounds.chime();
    const playCoolSound = (): void => {
      if (model.soundEnabledProperty.value) {
        coolSound.play();
      }
    };

    this.energyWorkBarChartsNode = new EnergyWorkBarChartsNode(
      model,
      this.energyBarsExpandedProperty,
      this.workBarsExpandedProperty,
      playCoolSound,
    );
    this.energyWorkBarChartsNode.top = SCREEN_VIEW_MARGIN;
    this.addChild(this.energyWorkBarChartsNode);

    const overheatNode = new OverheatNode(model, playCoolSound);
    overheatNode.center = new Vector2(330, 200);
    this.addChild(overheatNode);

    const messages = StringManager.getInstance().getMessageStrings();

    this.plotsNode = new RampPlotsNode(
      model,
      this.energyPlotExpandedProperty,
      this.workPlotExpandedProperty,
      this.forcePlotExpandedProperty,
      features.plotViewWidth,
    );
    this.plotsNode.left = SCREEN_VIEW_MARGIN;

    const hasRecordPlaybackBar = features.hasRecordPlaybackBar ?? false;
    // Tracked for pdomOrder (keyboard/reading traversal). Null on screens that
    // use the GoPauseClearPanel instead.
    let recordPlaybackControlBar: RecordPlaybackControlBar | null = null;
    // Opening a graph adds height upward, away from the bottom edge.
    this.plotsNode.boundsProperty.link(() => {
      this.plotsNode.bottom = this.layoutBounds.maxY - SCREEN_VIEW_MARGIN;
    });
    const requestClear = (): void => {
      showConfirmDialog(
        messages.confirmClearTitleStringProperty,
        messages.confirmClearGraphsStringProperty,
        StringManager.getInstance().getTimeControlStrings().clearStringProperty,
        () => model.timeSeriesModel.clear(),
      );
    };
    this.addChild(this.plotsNode);
    if (hasRecordPlaybackBar) {
      this.goPauseClearPanel = null;
      recordPlaybackControlBar = new RecordPlaybackControlBar(model.timeSeriesModel, requestClear);
      this.addChild(recordPlaybackControlBar);
    } else {
      this.goPauseClearPanel = new GoPauseClearPanel(model.timeSeriesModel, requestClear);
      this.addChild(this.goPauseClearPanel);
    }
    const recordingFullNode = new RecordingFullNode(model.timeSeriesModel, requestClear);
    this.addChild(recordingFullNode);

    if (features.hasMeasuringTape) {
      const measuringTapeUnitsProperty = new DerivedProperty(
        [StringManager.getInstance().getUnitStrings().metersStringProperty],
        (name): MeasuringTapeUnits => ({ name, multiplier: 1 / MODEL_VIEW_SCALE }),
      );

      const measuringTape = new MeasuringTapeNode(measuringTapeUnitsProperty, {
        visibleProperty: this.measuringTapeVisibleProperty,
        basePositionProperty: new Property(new Vector2(420, 450)),
        tipPositionProperty: new Property(new Vector2(520, 450)),
        textColor: TheRampColors.readoutTextColorProperty,
      });
      this.addChild(measuringTape);
      this.measuringTape = measuringTape;
    }

    this.controlPanel = new RampControlPanel(
      model,
      this,
      features,
      playCoolSound,
      this.measuringTapeVisibleProperty,
      this.zeroPointVisibleProperty,
    );
    this.controlPanel.right = this.layoutBounds.maxX - SCREEN_VIEW_MARGIN;
    this.controlPanel.top = SCREEN_VIEW_MARGIN;
    this.addChild(this.controlPanel);

    this.energyWorkBarChartsNode.right = this.controlPanel.left - 10;

    // Time controls sit to the right of the graphs, with the recording-full message directly above
    // them. On More Features the control panel reaches down beside them; on Introduction it does not.
    const timeControls = recordPlaybackControlBar ?? this.goPauseClearPanel;
    if (timeControls) {
      timeControls.right = hasRecordPlaybackBar ? this.controlPanel.left - 10 : this.controlPanel.right - 62;
      timeControls.bottom = this.layoutBounds.maxY - SCREEN_VIEW_MARGIN;
      recordingFullNode.boundsProperty.link(() => {
        recordingFullNode.centerX = timeControls.centerX;
        recordingFullNode.bottom = timeControls.top - 10;
      });
    }

    new CollisionSoundPlayer(model.collisionEmitter, model.soundEnabledProperty);

    const resetAllButton = new ResetAllButton({
      ...FLAT_RESET_ALL_BUTTON_OPTIONS,
      listener: () => {
        model.reset();
        this.reset();
      },
      right: this.layoutBounds.maxX - SCREEN_VIEW_MARGIN,
      bottom: this.layoutBounds.maxY - SCREEN_VIEW_MARGIN,
    });
    this.addChild(resetAllButton);

    // ── Accessibility: keyboard / reading traversal order ───────────────────────
    // Make Tab order and screen-reader reading order deterministic and
    // independent of child z-order: the ramp and object first, then the
    // diagram, the controls, the play/record controls, the charts and graphs,
    // the measuring tape, and Reset All last. ScreenView throws if you set pdomOrder on itself, so use a wrapper
    // Node. Conditionally-absent nodes are filtered out.
    this.addChild(
      new Node({
        pdomOrder: [
          this.sceneNode,
          zeroPointPeLineNode,
          freeBodyDiagramNode,
          overheatNode,
          this.controlPanel,
          this.goPauseClearPanel,
          recordPlaybackControlBar,
          recordingFullNode,
          this.energyWorkBarChartsNode,
          this.plotsNode,
          this.measuringTape ?? null,
          resetAllButton,
        ].filter((node) => node !== null),
      }),
    );

    const a11y = StringManager.getInstance().getCommonA11yStrings();
    const objectStrings = StringManager.getInstance().getObjectStrings();
    const objectNameProperties = {
      fileCabinet: objectStrings.fileCabinetStringProperty,
      refrigerator: objectStrings.refrigeratorStringProperty,
      piano: objectStrings.pianoStringProperty,
      crate: objectStrings.crateStringProperty,
      sleepyDog: objectStrings.sleepyDogStringProperty,
    };

    const objectUtterance = new Utterance();
    const announceObject = (selectedObject: typeof model.selectedObjectProperty.value): void => {
      objectUtterance.alert = StringUtils.fillIn(a11y.responses.objectSelectedPatternStringProperty.value, {
        object: objectNameProperties[selectedObject.nameKey].value,
        mass: String(roundSymmetric(selectedObject.mass)),
      });
      this.addAccessibleContextResponse(objectUtterance);
    };
    model.selectedObjectProperty.lazyLink(announceObject);

    const collisionUtterance = new Utterance({ alert: a11y.responses.wallCollisionStringProperty });
    const announceCollision = (): void => {
      this.addAccessibleContextResponse(collisionUtterance);
    };
    model.collisionEmitter.addListener(announceCollision);

    this.disposeEmitter.addListener(() => {
      model.selectedObjectProperty.unlink(announceObject);
      model.collisionEmitter.removeListener(announceCollision);
    });
  }

  /**
   * Resets view-side state (animations, panel visibility, etc.).
   * Called by the Reset All button listener.
   */
  public reset(): void {
    this.energyBarsExpandedProperty.reset();
    this.workBarsExpandedProperty.reset();
    this.energyPlotExpandedProperty.reset();
    this.workPlotExpandedProperty.reset();
    this.forcePlotExpandedProperty.reset();
    this.measuringTapeVisibleProperty.reset();
    this.zeroPointVisibleProperty.reset();
    this.measuringTape?.reset();
    this.energyWorkBarChartsNode.resetZoom();
    this.controlPanel.reset();
  }

  /**
   * Steps the view forward by dt seconds for animation.
   * @param _dt - elapsed time in seconds
   */
  public override step(_dt: number): void {
    // View animation hooks added in later phases.
  }
}
