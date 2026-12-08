/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { memo, useState } from "react";
import { PAGE_TRANSITIONS, isPageTransition, ANIMATION_SPEEDS, isAnimationSpeed, SCROLLBAR_MODES, isScrollbarMode, TOOLTIP_DELAY, isTooltipDelay, PRESENTATION_LABELS, presentationTarget } from "../../../../config/settings/interface/presentation";
import type { PresentationField, PresentationValues } from "../../../../config/settings/interface/presentation";
import { APPEARANCE_SETTINGS } from "../../../../config/settings/appearance/appearance-definition";
import { CONFIRMATION_STYLES } from "../../../../config/app/desktop/dialog";
import { desktopValueMessage } from "../../../../config/settings/desktop/desktop-label";
import { DesktopSelect, DesktopSwitch } from "../../../components/settings/desktop-setting";
import { SettingsSection } from "../../../components/settings/settings-section";
import { SettingTiming } from "../../../components/settings/setting-timing";
import type { SettingsProps } from "../../../client/settings/settings-types";

type Props = Pick<SettingsProps, "appearance" | "text" | "change" | "busy" | "desktopSettings" | "changeDesktop">;
type BooleanField = { [K in PresentationField]: PresentationValues[K] extends boolean ? K : never }[PresentationField];

function FieldLabel({ field, text }: Pick<Props, "text"> & {
  field: PresentationField
}) {
  return (<span className="contextual-help-anchor"><label htmlFor={presentationTarget(field)}>{text({ id: PRESENTATION_LABELS[field] })}</label><SettingTiming timing={APPEARANCE_SETTINGS.presentation.timing} text={text} description={{ id: `ui.interface.${field}.help` }} /></span>);
}

function PresentationSwitch({ field, appearance, text, change, busy }: Props & {
  field: BooleanField
}) {
  const checked = appearance.presentation[field];
  return (<div className="field">
    <FieldLabel field={field} text={text} />
    <button id={presentationTarget(field)} className="setting-switch" type="button" role="switch" aria-checked={checked} aria-label={text({ id: PRESENTATION_LABELS[field] })} disabled={busy} onClick={() => change({
      ...appearance,
      presentation: { ...appearance.presentation, [field]: !checked }
    })}>
      <span className="setting-switch-track" aria-hidden="true" />
      <span>{text({ id: checked ? "ui.enabled" : "ui.disabled" })}</span>
    </button>
  </div>);
}

function TooltipDelayField({ appearance, text, change, busy }: Props) {
  const current = appearance.presentation.tooltipDelay;
  const [draft, setDraft] = useState(String(current));
  const value = draft.trim() ? Number(draft) : NaN;
  const valid = isTooltipDelay(value);

  function commit() {
    setDraft(String(current));
    if (!valid || busy || current === value) return;

    change({
      ...appearance,
      presentation: { ...appearance.presentation, tooltipDelay: value }
    });
  }

  return (<div className="field">
    <FieldLabel field="tooltipDelay" text={text} />
    <input id={presentationTarget("tooltipDelay")} type="number" min={TOOLTIP_DELAY.minimum} max={TOOLTIP_DELAY.maximum} step={TOOLTIP_DELAY.step} value={draft} disabled={busy} aria-invalid={!valid} onChange={(event) => setDraft(event.currentTarget.value)} onBlur={commit} onKeyDown={(event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        commit();
      } else if (event.key === "Escape") {
        event.preventDefault();
        setDraft(String(current));
      }
    }} />
  </div>);
}

function ScrollbarField({ appearance, text, change, busy }: Props) {
  return (<div className="field">
    <FieldLabel field="scrollbars" text={text} />
    <select id={presentationTarget("scrollbars")} value={appearance.presentation.scrollbars} disabled={busy} onChange={(event) => {
      const scrollbars = event.currentTarget.value;
      if (isScrollbarMode(scrollbars)) change({
        ...appearance,
        presentation: { ...appearance.presentation, scrollbars }
      });
    }}>
      {SCROLLBAR_MODES.map((mode) => <option key={mode} value={mode}>{text({ id: `ui.interface.scrollbars.${mode}` })}</option>)}
    </select>
  </div>);
}

function AnimationSpeedField({ appearance, text, change, busy }: Props) {
  return (<div className="field">
    <FieldLabel field="animationSpeed" text={text} />
    <select id={presentationTarget("animationSpeed")} value={appearance.presentation.animationSpeed} disabled={busy} onChange={(event) => {
      const animationSpeed = Number(event.currentTarget.value);
      if (isAnimationSpeed(animationSpeed)) change({
        ...appearance,
        presentation: { ...appearance.presentation, animationSpeed }
      });
    }}>
      {ANIMATION_SPEEDS.map((value) => <option key={value} value={value}>{text({
        id: "ui.interface.multiplier",
        params: { value }
      })}</option>)}
    </select>
  </div>);
}

function PageTransitionField({ appearance, text, change, busy }: Props) {
  return (<div className="field">
    <FieldLabel field="pageTransition" text={text} />
    <select id={presentationTarget("pageTransition")} value={appearance.presentation.pageTransition} disabled={busy} onChange={(event) => {
      const pageTransition = event.currentTarget.value;
      if (isPageTransition(pageTransition)) change({
        ...appearance,
        presentation: { ...appearance.presentation, pageTransition }
      });
    }}>
      {PAGE_TRANSITIONS.map((value) => <option key={value} value={value}>{text({ id: `ui.interface.pageTransition.${value}` })}</option>)}
    </select>
  </div>);
}

export const PresentationSettings = memo(function PresentationSettings(props: Props) {
  return (<>
    <SettingsSection category="interface" section="auxiliary" text={props.text}>
      <div className="settings-paired-fields settings-aligned-fields">
        <div className="settings-unframed-column">
          <PresentationSwitch {...props} field="statusBar" />
          <ScrollbarField {...props} />
          <DesktopSelect {...props} setting="confirmationStyle" choices={CONFIRMATION_STYLES.map((value) => ({ value, label: props.text(desktopValueMessage(value, "confirmationStyle")) }))} />
        </div>
        <div className="settings-framed-column">
          <PresentationSwitch {...props} field="tooltips" />
          <TooltipDelayField key={props.appearance.presentation.tooltipDelay} {...props} />
          <PresentationSwitch {...props} field="contextHelp" />
        </div>
      </div>
    </SettingsSection>
    <SettingsSection category="interface" section="animation" text={props.text}>
      <div className="settings-paired-fields settings-aligned-fields">
        <PresentationSwitch {...props} field="uiAnimations" />
        <AnimationSpeedField {...props} />
        <PageTransitionField {...props} />
        <DesktopSwitch {...props} setting="windowFade" />
        <PresentationSwitch {...props} field="pauseInactive" />
        <PresentationSwitch {...props} field="syncReducedMotion" />
      </div>
    </SettingsSection>
  </>);
});
