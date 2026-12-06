/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useState } from "react";
import { isPresetName } from "../../../../config/settings/theme/theme-presets";
import { APPEARANCE_SETTINGS } from "../../../../config/settings/appearance/appearance-definition";
import { UI_TARGETS } from "../../../../config/ui/navigation/navigation";
import { SettingTiming } from "../../../components/settings/setting-timing";
import type { SettingsProps } from "../../../client/settings/settings-types";

type Props = Pick<SettingsProps, "appearance" | "text" | "changePreset" | "transferTheme" | "busy">;

export function ThemePresetSettings({ appearance, text, changePreset, transferTheme, busy }: Props) {
  const { entries, selected } = appearance.themePresets;
  const [id, setId] = useState(selected ?? "");
  const [name, setName] = useState("");
  const preset = entries.find((entry) => entry.id === id);
  const valid = isPresetName(name.trim());

  return (<div className="settings-category-fields theme-preset-fields">
    <div className="settings-paired-fields settings-aligned-fields">
      <div className="field">
        <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.themePresets}>{text({ id: "ui.theme.presets" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.themePresets.timing} text={text} description={{ id: "ui.theme.presets.help" }} details={[text({ id: "ui.theme.transfer.help" })]} /></span>
        <select id={UI_TARGETS.themePresets} disabled={busy} value={preset?.id ?? ""} onChange={(event) => {
          const next = entries.find((entry) => entry.id === event.currentTarget.value);
          setId(next?.id ?? "");
          setName(next?.name ?? "");
        }}>
          <option value="">{text({ id: "ui.theme.preset.current" })}</option>
          {entries.map((entry, index) => <option key={entry.id} value={entry.id}>{entry.name}{entries.filter(({ name: other }) => other === entry.name).length > 1 ? ` (${index + 1})` : ""}{selected === entry.id ? ` — ${text({ id: "ui.theme.preset.active" })}` : ""}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor={UI_TARGETS.themePresetName}>{text({ id: "ui.theme.preset.name" })}</label>
        <input id={UI_TARGETS.themePresetName} type="text" disabled={busy} value={name} onChange={(event) => setName(event.currentTarget.value)} />
      </div>
    </div>
    <div className="settings-paired-actions">
      <button className="quiet-button" type="button" disabled={busy || !valid} onClick={() => void changePreset({ action: "save", name: name.trim() })}>{text({ id: "ui.theme.preset.save" })}</button>
      <button className="quiet-button" type="button" disabled={busy || !valid || !preset} onClick={() => {
        if (preset) void changePreset({ action: "duplicate", id: preset.id, name: name.trim() });
      }}>{text({ id: "ui.theme.preset.duplicate" })}</button>
      <button className="quiet-button" type="button" disabled={busy || !valid || !preset || name.trim() === preset.name} onClick={() => {
        if (preset) void changePreset({ action: "rename", id: preset.id, name: name.trim() });
      }}>{text({ id: "ui.theme.preset.rename" })}</button>
      <button className="quiet-button" type="button" disabled={busy || !preset || selected === preset.id} onClick={() => {
        if (preset) void changePreset({ action: "apply", id: preset.id });
      }}>{text({ id: "ui.desktop.apply" })}</button>
      <button className="quiet-button" type="button" disabled={busy || !preset} onClick={() => {
        if (preset) void changePreset({ action: "delete", id: preset.id }).then((saved) => {
          if (saved) {
            setId("");
            setName("");
          }
        });
      }}>{text({ id: "ui.theme.preset.delete" })}</button>
    </div>
    <div className="settings-paired-actions">
      <button id={UI_TARGETS.themeImport} className="quiet-button" type="button" disabled={busy} onClick={() => void transferTheme("import", preset?.id ?? null)}>{text({ id: "ui.theme.transfer.import" })}</button>
      <button id={UI_TARGETS.themeExport} className="quiet-button" type="button" disabled={busy} onClick={() => void transferTheme("export", preset?.id ?? null)}>{text({ id: "ui.theme.transfer.export" })}</button>
    </div>
  </div>);
}
