/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DISPLAY_MODES } from "../../../config/settings/desktop/window-geometry";
import type { DisplayPreference } from "../../../config/settings/desktop/window-geometry";
import { DesktopSelect } from "./desktop-setting";
import type { DesktopChoice, DesktopControlProps } from "./desktop-setting";
import type { SettingsProps } from "../../client/settings/settings-types";

export function DisplaySetting(props: DesktopControlProps & Pick<SettingsProps, "displays">) {
  const { displays, text, desktopSettings } = props;
  const current = desktopSettings.display.record.value;
  const choices: DesktopChoice<DisplayPreference>[] = DISPLAY_MODES.map((value) => ({ value, label: text({ id: `ui.desktop.display.${value}` }) }));

  for (const { id, label, workArea, scaleFactor } of displays) choices.push({ value: id, label: `${label || text({ id: "ui.desktop.display.number" })} (${workArea.width} × ${workArea.height}, ${scaleFactor}×, ${id})` });
  if (typeof current === "number" && !displays.some(({ id }) => id === current)) choices.push({ value: current, label: `${text({ id: "ui.desktop.display.unavailable" })} (${current})`, disabled: true });

  return <DesktopSelect {...props} setting="display" choices={choices} />;
}
