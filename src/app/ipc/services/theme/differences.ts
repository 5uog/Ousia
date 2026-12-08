/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { THEME_VISUAL_KEYS } from "../../../../config/settings/theme/theme-visuals";
import { THEME_COLOR_ROLES } from "../../../../config/settings/theme/theme-colors";
import type { ThemeDefinition } from "../../../../config/settings/theme/theme-presets";
import type { Language } from "../../../../config/settings/appearance/appearance";
import { translate } from "../../../../config/shared/messages/catalog";

export function themeTransferDifferences(language: Language, previousName: string, name: string, previous: ThemeDefinition, next: ThemeDefinition, imageChanged: boolean): string {
  const lines: string[] = [];
  const difference = (label: string, before: string, after: string) => {
    if (before === after) return;
    lines.push(`${label} ${translate(language, {
      id: "ui.theme.transfer.difference",
      params: { before, after }
    })}`);
  };

  difference(translate(language, { id: "ui.theme.preset.name" }), previousName, name);
  difference(translate(language, { id: "ui.theme" }), translate(language, { id: `ui.theme.${previous.theme}` }), translate(language, { id: `ui.theme.${next.theme}` }));
  difference(translate(language, { id: "ui.theme.custom.base" }), translate(language, { id: `ui.theme.${previous.customTheme.base}` }), translate(language, { id: `ui.theme.${next.customTheme.base}` }));

  difference(translate(language, { id: "ui.theme.schedule.light" }), previous.themeSchedule.light, next.themeSchedule.light);
  difference(translate(language, { id: "ui.theme.schedule.dark" }), previous.themeSchedule.dark, next.themeSchedule.dark);

  const inherit = translate(language, { id: "ui.theme.color.inherit" });
  for (const role of THEME_COLOR_ROLES) difference(translate(language, { id: `ui.theme.color.${role}` }), previous.customTheme.colors[role] ?? inherit, next.customTheme.colors[role] ?? inherit);
  for (const key of THEME_VISUAL_KEYS) difference(translate(language, { id: `ui.theme.visual.${key}` }), `${previous.visuals[key]}%`, `${next.visuals[key]}%`);

  difference(translate(language, { id: "ui.theme.background.mode" }), translate(language, { id: `ui.theme.background.mode.${previous.backgroundMode}` }), translate(language, { id: `ui.theme.background.mode.${next.backgroundMode}` }));
  if (imageChanged) lines.push(translate(language, { id: "ui.theme.transfer.image_changed" }));

  return lines.length ? lines.join("\n") : translate(language, { id: "ui.theme.transfer.no_difference" });
}
