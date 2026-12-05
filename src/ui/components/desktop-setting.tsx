/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DESKTOP_SETTINGS, desktopSettingTarget } from "../../config/settings/desktop";
import type { DesktopSettingId, DesktopValue, DesktopValues } from "../../config/settings/desktop";
import { isWindowSize } from "../../config/settings/window-geometry";
import { isStartupWindowState, isCloseBehavior } from "../../config/settings/window-behavior";
import { SettingTiming } from "./setting-timing";
import type { SettingsProps } from "../client/settings-types";

export type DesktopControlProps = Pick<SettingsProps, "desktopSettings" | "changeDesktop" | "text" | "busy">;
type BooleanSetting = { [K in DesktopSettingId]: DesktopValues[K] extends boolean ? K : never }[DesktopSettingId];

export function desktopSettingLabelId(key: DesktopSettingId) {
  return `${desktopSettingTarget(key)}-label`;
}

function effectiveLabel(effective: DesktopValue, text: DesktopControlProps["text"]) {
  if (typeof effective === "boolean") return text({ id: effective ? "ui.enabled" : "ui.disabled" });
  if (isWindowSize(effective)) return text({
    id: "ui.desktop.dimensions",
    params: { width: effective.width, height: effective.height }
  });
  if (isStartupWindowState(effective)) return text({ id: `ui.desktop.startupState.${effective}` });
  if (isCloseBehavior(effective)) return text({ id: `ui.desktop.closeBehavior.${effective}` });
  if (typeof effective === "number") return `${text({ id: "ui.desktop.display.number" })} (${effective})`;
  return text({ id: `ui.desktop.display.${effective}` });
}

export function DesktopSettingLabel({ setting, desktopSettings, text }: Pick<DesktopControlProps, "desktopSettings" | "text"> & {
  setting: DesktopSettingId
}) {
  const definition = DESKTOP_SETTINGS[setting];
  const { application } = desktopSettings[setting];
  const details = application.status === "failed" ? [text(application.error)] : [];
  const { effective, stored } = application;
  if (effective !== null && (application.status !== "applied" || (isWindowSize(effective) && isWindowSize(stored) && (effective.width !== stored.width || effective.height !== stored.height)) || (!isWindowSize(effective) && effective !== stored))) {
    const value = effectiveLabel(effective, text);
    details.push(text({
      id: "ui.setting.effective",
      params: { value }
    }));
  }

  return (<span className="contextual-help-anchor"><span id={desktopSettingLabelId(setting)}>{text({ id: definition.label })}</span><SettingTiming timing={definition.timing} text={text} description={{ id: definition.help }} details={details} /></span>);
}

export function DesktopSwitch({ setting, desktopSettings, text, changeDesktop, busy }: DesktopControlProps & {
  setting: BooleanSetting
}) {
  const { record, application } = desktopSettings[setting];
  const checked = record.value === true;

  return (<div className="field">
    <DesktopSettingLabel setting={setting} desktopSettings={desktopSettings} text={text} />
    <button id={desktopSettingTarget(setting)} className="setting-switch" type="button" role="switch" aria-checked={checked} aria-labelledby={desktopSettingLabelId(setting)} aria-invalid={application.status === "failed"} disabled={busy} onClick={() => changeDesktop(setting, !checked)}>
      <span className="setting-switch-track" aria-hidden="true" />
      <span>{text({ id: checked ? "ui.enabled" : "ui.disabled" })}</span>
    </button>
    {application.status === "failed" && (<><p role="alert">{text(application.error)}</p>{application.timing === "immediate" && (<button className="quiet-button" type="button" disabled={busy} onClick={() => changeDesktop(setting, checked)}>{text({ id: "ui.retry" })}</button>)}</>)}
  </div>);
}

export type DesktopChoice<T extends DesktopValues[DesktopSettingId]> = Readonly<{
  value: T;
  label: string;
  disabled?: boolean
}>;

export function DesktopSelect<K extends DesktopSettingId>({ setting, choices, desktopSettings, text, changeDesktop, busy }: DesktopControlProps & {
  setting: K;
  choices: readonly DesktopChoice<DesktopValues[K]>[]
}) {
  const { record, application } = desktopSettings[setting];
  return (<div className="field">
    <DesktopSettingLabel setting={setting} desktopSettings={desktopSettings} text={text} />
    <select id={desktopSettingTarget(setting)} aria-labelledby={desktopSettingLabelId(setting)} aria-invalid={application.status === "failed"} value={String(record.value)} disabled={busy} onChange={(event) => {
      const choice = choices.find(({ value, disabled }) => !disabled && String(value) === event.target.value);
      if (choice) changeDesktop(setting, choice.value);
    }}>
      {choices.map(({ value, label, disabled }) => (<option key={String(value)} value={String(value)} disabled={disabled}>{label}</option>))}
    </select>
    {application.status === "failed" && (<p role="alert">{text(application.error)}</p>)}
  </div>);
}
