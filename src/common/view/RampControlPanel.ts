/**
 * RampControlPanel.ts
 *
 * Right-side control panel: object chooser, sliders, checkboxes, and action buttons.
 */
import { BooleanProperty, DerivedProperty, NumberProperty, type ReadOnlyProperty } from "scenerystack/axon";
import { clamp, Range } from "scenerystack/dot";
import { HBox, type Node, Text, VBox } from "scenerystack/scenery";
import { NumberControl, PhetFont } from "scenerystack/scenery-phet";
import type { VerticalCheckboxGroupItem } from "scenerystack/sun";
import { AccordionBox, Checkbox, Panel, VerticalCheckboxGroup } from "scenerystack/sun";
import { Tandem } from "scenerystack/tandem";
import { StringManager } from "../../i18n/StringManager.js";
import TheRampColors from "../../TheRampColors.js";
import { APPLIED_FORCE_RANGE, FRICTION_RANGE, MASS_RANGE, POSITION_RANGE } from "../../TheRampConstants.js";
import type { RampModel } from "../model/RampModel.js";
import { CoolRampButton } from "./CoolRampButton.js";
import { ObjectComboBox } from "./ObjectComboBox.js";
import { ObjectSelectionPanel } from "./ObjectSelectionPanel.js";
import type { RampScreenViewFeatures } from "./RampScreenViewFeatures.js";

const LABEL_FONT = new PhetFont(13);

/**
 * Creates a NumberProperty that bidirectionally syncs with a model property
 * via optional unit-conversion transforms. Handles range clamping on both ends,
 * so callers don't need a local `syncing` flag or duplicate lazyLink boilerplate.
 *
 * @param modelProperty - the authoritative source-of-truth property on the model
 * @param range - display range for the adapter (clamped on both read and write)
 * @param toAdapter - transforms a model value to the display domain (default: identity)
 * @param toModel - transforms a display value back to the model domain (default: identity)
 */
function createAdaptedNumberProperty(
  modelProperty: NumberProperty,
  range: Range,
  toAdapter: (modelValue: number) => number = (v) => v,
  toModel: (adapterValue: number) => number = (v) => v,
): NumberProperty {
  const adapterProperty = new NumberProperty(clamp(toAdapter(modelProperty.value), range.min, range.max), { range });
  let syncing = false;
  adapterProperty.lazyLink((value) => {
    if (!syncing) {
      syncing = true;
      modelProperty.value = toModel(value);
      syncing = false;
    }
  });
  modelProperty.lazyLink((value) => {
    if (!syncing) {
      syncing = true;
      adapterProperty.value = clamp(toAdapter(value), range.min, range.max);
      syncing = false;
    }
  });
  return adapterProperty;
}
const TITLE_FONT = new PhetFont({ size: 14, weight: "bold" });
const SECTION_TITLE_FONT = new PhetFont({ size: 12, weight: "bold" });

const CHECKBOX_GROUP_OPTIONS = {
  spacing: 2,
  tandem: Tandem.OPT_OUT,
  checkboxOptions: {
    checkboxColor: TheRampColors.textColorProperty,
    checkboxColorBackground: TheRampColors.panelBackgroundColorProperty,
  },
};

const numberControlTitleOptions = {
  font: LABEL_FONT,
  fill: TheRampColors.textColorProperty,
  maxWidth: 140,
};

function createNumberControl(
  titleProperty: ReadOnlyProperty<string>,
  numberProperty: NumberProperty,
  range: Range,
  decimalPlaces: number,
  sliderOptions?: { startDrag?: () => void },
): NumberControl {
  const options: {
    accessibleName: ReadOnlyProperty<string>;
    titleNodeOptions: typeof numberControlTitleOptions;
    numberDisplayOptions: {
      decimalPlaces: number;
      textOptions: { font: PhetFont; fill: typeof TheRampColors.readoutTextColorProperty };
    };
    layoutFunction: ReturnType<typeof NumberControl.createLayoutFunction1>;
    sliderOptions?: { startDrag?: () => void };
  } = {
    accessibleName: titleProperty,
    layoutFunction: NumberControl.createLayoutFunction1({ ySpacing: 2 }),
    titleNodeOptions: numberControlTitleOptions,
    numberDisplayOptions: {
      decimalPlaces,
      textOptions: { font: LABEL_FONT, fill: TheRampColors.readoutTextColorProperty },
    },
  };
  if (sliderOptions !== undefined) {
    options.sliderOptions = sliderOptions;
  }
  return new NumberControl(titleProperty, numberProperty, range, options);
}

function createAngleControl(model: RampModel): NumberControl {
  const controls = StringManager.getInstance().getControlStrings();
  const ANGLE_DISPLAY_RANGE = new Range(0, 90);
  const angleDegreesProperty = createAdaptedNumberProperty(
    model.rampAngleProperty,
    ANGLE_DISPLAY_RANGE,
    (rad) => (rad * 180) / Math.PI,
    (deg) => (deg * Math.PI) / 180,
  );
  return createNumberControl(controls.rampAngleStringProperty, angleDegreesProperty, ANGLE_DISPLAY_RANGE, 0);
}

function createMassControl(model: RampModel): NumberControl {
  const controls = StringManager.getInstance().getControlStrings();
  const massAdapterProperty = createAdaptedNumberProperty(model.massProperty, MASS_RANGE);
  return createNumberControl(controls.massStringProperty, massAdapterProperty, MASS_RANGE, 0);
}

function createFrictionControl(model: RampModel): NumberControl {
  const controls = StringManager.getInstance().getControlStrings();

  const coefficientProperty = new NumberProperty(
    clamp(model.kineticFrictionProperty.value, FRICTION_RANGE.min, FRICTION_RANGE.max),
    { range: FRICTION_RANGE },
  );

  let syncing = false;
  coefficientProperty.lazyLink((coeff) => {
    if (!(syncing || model.frictionlessProperty.value)) {
      model.staticFrictionProperty.value = coeff;
      model.kineticFrictionProperty.value = coeff;
    }
  });

  // Sync slider back from model — needed so Reset All, object changes and Frictionless (0) keep the slider honest.
  model.kineticFrictionProperty.lazyLink((coeff) => {
    if (!syncing) {
      syncing = true;
      coefficientProperty.value = clamp(coeff, FRICTION_RANGE.min, FRICTION_RANGE.max);
      syncing = false;
    }
  });

  const control = createNumberControl(
    controls.frictionCoefficientStringProperty,
    coefficientProperty,
    FRICTION_RANGE,
    2,
  );
  control.enabledProperty = DerivedProperty.not(model.frictionlessProperty);
  return control;
}

function createForceVisibilitySection(model: RampModel, expandedProperty: BooleanProperty): AccordionBox {
  const controls = StringManager.getInstance().getControlStrings();
  const forces = StringManager.getInstance().getForceStrings();
  const visibility = model.vectorVisibility;

  const forceItems: {
    property: BooleanProperty;
    label: ReadOnlyProperty<string>;
    color: typeof TheRampColors.appliedForceColorProperty;
  }[] = [
    {
      property: visibility.appliedVisibleProperty,
      label: forces.appliedStringProperty,
      color: TheRampColors.appliedForceColorProperty,
    },
    {
      property: visibility.gravityVisibleProperty,
      label: forces.gravityStringProperty,
      color: TheRampColors.gravityForceColorProperty,
    },
    {
      property: visibility.normalVisibleProperty,
      label: forces.normalStringProperty,
      color: TheRampColors.normalForceColorProperty,
    },
    {
      property: visibility.frictionVisibleProperty,
      label: forces.frictionStringProperty,
      color: TheRampColors.frictionForceColorProperty,
    },
    {
      property: visibility.wallVisibleProperty,
      label: forces.wallStringProperty,
      color: TheRampColors.wallForceColorProperty,
    },
    {
      property: visibility.totalVisibleProperty,
      label: forces.totalStringProperty,
      color: TheRampColors.totalForceColorProperty,
    },
  ];

  const items: VerticalCheckboxGroupItem[] = forceItems.map((item) => ({
    property: item.property,
    createNode: () =>
      new Text(item.label, {
        font: LABEL_FONT,
        fill: item.color,
        maxWidth: 80,
      }),
  }));

  // Two columns keep the open section short enough for the panel to fit on screen.
  const half = Math.ceil(items.length / 2);
  const checkboxColumns = new HBox({
    spacing: 12,
    align: "top",
    children: [items.slice(0, half), items.slice(half)].map(
      (column) => new VerticalCheckboxGroup(column, CHECKBOX_GROUP_OPTIONS),
    ),
  });

  return new AccordionBox(checkboxColumns, {
    titleNode: new Text(controls.forcesToShowStringProperty, {
      font: SECTION_TITLE_FONT,
      fill: TheRampColors.textColorProperty,
      maxWidth: 200,
    }),
    expandedProperty,
    useExpandedBoundsWhenCollapsed: false,
    fill: TheRampColors.panelBackgroundColorProperty,
    stroke: TheRampColors.panelBorderColorProperty,
    tandem: Tandem.OPT_OUT,
  });
}

function createCoordinateFramesSection(model: RampModel, expandedProperty: BooleanProperty): AccordionBox {
  const controls = StringManager.getInstance().getControlStrings();
  const visibility = model.vectorVisibility;

  const frameItems: { property: BooleanProperty; label: ReadOnlyProperty<string> }[] = [
    { property: visibility.entireVectorsProperty, label: controls.entireVectorsStringProperty },
    { property: visibility.parallelComponentsProperty, label: controls.parallelComponentsStringProperty },
    { property: visibility.perpendicularComponentsProperty, label: controls.perpendicularComponentsStringProperty },
    { property: visibility.xComponentsProperty, label: controls.xComponentsStringProperty },
    { property: visibility.yComponentsProperty, label: controls.yComponentsStringProperty },
  ];

  const items: VerticalCheckboxGroupItem[] = frameItems.map((item) => ({
    property: item.property,
    createNode: () =>
      new Text(item.label, {
        font: LABEL_FONT,
        fill: TheRampColors.textColorProperty,
        maxWidth: 180,
      }),
  }));

  const checkboxGroup = new VerticalCheckboxGroup(items, CHECKBOX_GROUP_OPTIONS);

  return new AccordionBox(checkboxGroup, {
    titleNode: new Text(controls.coordinateFramesStringProperty, {
      font: SECTION_TITLE_FONT,
      fill: TheRampColors.textColorProperty,
      maxWidth: 200,
    }),
    expandedProperty,
    useExpandedBoundsWhenCollapsed: false,
    fill: TheRampColors.panelBackgroundColorProperty,
    stroke: TheRampColors.panelBorderColorProperty,
    tandem: Tandem.OPT_OUT,
  });
}

export class RampControlPanel extends Panel {
  private readonly forcesExpandedProperty: BooleanProperty;
  private readonly framesExpandedProperty: BooleanProperty;

  public constructor(
    model: RampModel,
    listParent: Node,
    features: RampScreenViewFeatures,
    playCoolSound: () => void,
    measuringTapeVisibleProperty: BooleanProperty,
    zeroPointVisibleProperty: BooleanProperty,
  ) {
    const controls = StringManager.getInstance().getControlStrings();
    const a11y = StringManager.getInstance().getCommonA11yStrings();

    // The panel is only tall enough for one open section, so opening either closes the other.
    const forcesExpandedProperty = new BooleanProperty(false);
    const framesExpandedProperty = new BooleanProperty(false);
    forcesExpandedProperty.lazyLink((expanded) => {
      if (expanded) {
        framesExpandedProperty.value = false;
      }
    });
    framesExpandedProperty.lazyLink((expanded) => {
      if (expanded) {
        forcesExpandedProperty.value = false;
      }
    });

    const children: Node[] = [];

    if (features.hasObjectComboBox) {
      const objectComboBox = new ObjectComboBox(model, listParent);
      const chooseTitle = new Text(controls.chooseObjectStringProperty, {
        font: TITLE_FONT,
        fill: TheRampColors.textColorProperty,
        maxWidth: 85,
      });
      children.push(
        new HBox({
          spacing: 6,
          children: [chooseTitle, objectComboBox],
        }),
      );
    } else {
      children.push(new ObjectSelectionPanel(model));
    }

    const ensureRecordOnDrag = (): void => {
      model.timeSeriesModel.ensureRecordMode();
    };

    const coolRampButton = new CoolRampButton({
      radius: 18,
      accessibleName: controls.coolRampStringProperty,
      listener: () => {
        model.clearHeat();
        playCoolSound();
        coolRampButton.addAccessibleContextResponse(a11y.responses.rampCooledStringProperty);
      },
    });

    const quickControls = new HBox({
      spacing: 12,
      children: [
        new Checkbox(
          model.frictionlessProperty,
          new Text(controls.frictionlessStringProperty, {
            font: LABEL_FONT,
            fill: TheRampColors.textColorProperty,
            maxWidth: 105,
          }),
          {
            checkboxColor: TheRampColors.textColorProperty,
            checkboxColorBackground: TheRampColors.panelBackgroundColorProperty,
            accessibleContextResponseChecked: a11y.responses.frictionlessOnStringProperty,
            accessibleContextResponseUnchecked: a11y.responses.frictionlessOffStringProperty,
          },
        ),
        new Checkbox(
          model.soundEnabledProperty,
          new Text(controls.soundStringProperty, {
            font: LABEL_FONT,
            fill: TheRampColors.textColorProperty,
            maxWidth: 45,
          }),
          {
            checkboxColor: TheRampColors.textColorProperty,
            checkboxColorBackground: TheRampColors.panelBackgroundColorProperty,
          },
        ),
        coolRampButton,
      ],
    });

    children.push(
      quickControls,
      createAngleControl(model),
      createNumberControl(controls.positionStringProperty, model.globalPositionProperty, POSITION_RANGE, 1, {
        startDrag: ensureRecordOnDrag,
      }),
      createNumberControl(controls.appliedForceStringProperty, model.appliedForceProperty, APPLIED_FORCE_RANGE, 0, {
        startDrag: ensureRecordOnDrag,
      }),
    );

    if (features.hasFrictionSlider) {
      children.push(createFrictionControl(model));
    }

    if (features.hasMassSlider) {
      children.push(createMassControl(model));
    }

    if (features.hasForceVisibilityControls) {
      children.push(createForceVisibilitySection(model, forcesExpandedProperty));
    }

    if (features.hasVectorFrameControls) {
      children.push(createCoordinateFramesSection(model, framesExpandedProperty));
    }

    if (features.hasMeasuringTape) {
      children.push(
        new Checkbox(
          measuringTapeVisibleProperty,
          new Text(controls.measuringTapeStringProperty, {
            font: LABEL_FONT,
            fill: TheRampColors.textColorProperty,
            maxWidth: 150,
          }),
          {
            checkboxColor: TheRampColors.textColorProperty,
            checkboxColorBackground: TheRampColors.panelBackgroundColorProperty,
          },
        ),
      );
    }

    if (features.hasZeroPointControl) {
      children.push(
        new Checkbox(
          zeroPointVisibleProperty,
          new Text(controls.showZeroPointPeStringProperty, {
            font: LABEL_FONT,
            fill: TheRampColors.textColorProperty,
            maxWidth: 150,
          }),
          {
            checkboxColor: TheRampColors.textColorProperty,
            checkboxColorBackground: TheRampColors.panelBackgroundColorProperty,
          },
        ),
      );
    }

    const content = new VBox({
      spacing: 6,
      align: "left",
      maxWidth: 230,
      children,
    });

    super(content, {
      fill: TheRampColors.panelBackgroundColorProperty,
      stroke: TheRampColors.panelBorderColorProperty,
      xMargin: 8,
      yMargin: 6,
    });

    this.forcesExpandedProperty = forcesExpandedProperty;
    this.framesExpandedProperty = framesExpandedProperty;
  }

  /** Closes both force sections (Reset All). */
  public reset(): void {
    this.forcesExpandedProperty.reset();
    this.framesExpandedProperty.reset();
  }
}
