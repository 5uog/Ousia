/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BackgroundGifSelection } from "../../../../config/settings/theme/theme-background";
import { DEFAULT_BACKGROUND_MODE } from "../../../../config/settings/theme/theme-background";
import { DEFAULT_THEME_VISUALS, sameThemeVisuals, THEME_VISUAL_KEYS } from "../../../../config/settings/theme/theme-visuals";
import { backgroundImageMessage, themeColorMessages, themeVisualMessages } from "../../../../config/settings/appearance/appearance-log";
import { sameThemeSchedule } from "../../../../config/settings/theme/theme-schedule";
import type { ThemeSchedule } from "../../../../config/settings/theme/theme-schedule";
import { EMPTY_THEME_COLORS, sameThemeColors, THEME_COLOR_ROLES } from "../../../../config/settings/theme/theme-colors";
import { activeThemeColors, effectiveThemeBackground, effectiveThemeVisuals, isAppearanceProjection, resolveTheme } from "../../../../config/settings/theme/theme";
import type { AppearanceProjection } from "../../../../config/settings/theme/theme";
import type { Appearance } from "../../../../config/settings/appearance/appearance";
import { translate } from "../../../../config/shared/messages/catalog";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";
import type { LogAppender } from "../../../../config/event-stream/entry";

export function createThemeObservation(append: LogAppender, readBackgroundGif?: (id: string) => BackgroundGifSelection | null) {
  let projectedAppearance: AppearanceProjection | null = null;
  let projectedMode: Appearance["theme"] | null = null;
  let projectedPreset: string | null = null;
  let projectedSchedule: ThemeSchedule | null = null;

  function confirmAppearance(appearance: Appearance, resolvedTheme: ReturnType<typeof resolveTheme>, projectionRevision: number, observed: AppearanceProjection) {
    if (!isAppearanceProjection(observed)) throw new ApplicationFailure({ id: "error.invalid.request" });
    if (observed.revision !== projectionRevision) return false;

    const { language } = appearance;
    const expectedColors = activeThemeColors(appearance, resolvedTheme);
    const expectedVisuals = effectiveThemeVisuals(appearance);
    const expectedBackground = effectiveThemeBackground(appearance);

    if (observed.highContrast !== appearance.highContrast || observed.language !== language || observed.theme !== resolvedTheme || !sameThemeColors(observed.colors, expectedColors) || !sameThemeVisuals(observed.visuals, expectedVisuals) || observed.backgroundImage !== expectedBackground || observed.backgroundMode !== appearance.backgroundMode) {
      const detail: string[] = [];
      const difference = (expected: string, actual: string) => translate(language, {
        id: "diagnostic.appearance.projection",
        params: { expected, observed: actual }
      });

      if (observed.language !== language) detail.push(difference(translate(language, { id: `ui.language.${language}` }), translate(language, { id: `ui.language.${observed.language}` })));
      if (observed.theme !== resolvedTheme) detail.push(difference(translate(language, { id: `ui.theme.${resolvedTheme}` }), translate(language, { id: `ui.theme.${observed.theme}` })));
      if (observed.highContrast !== appearance.highContrast) detail.push(translate(language, { id: "diagnostic.theme.contrast.mismatch" }));

      for (const role of THEME_COLOR_ROLES) {
        if (expectedColors[role]?.toLowerCase() === observed.colors[role]?.toLowerCase()) continue;
        const label = translate(language, { id: `ui.theme.color.${role}` });
        const inherited = translate(language, { id: "ui.theme.color.inherit" });
        detail.push(difference(`${label} ${expectedColors[role] ?? inherited}`, `${label} ${observed.colors[role] ?? inherited}`));
      }

      for (const key of THEME_VISUAL_KEYS) {
        if (observed.visuals[key] === expectedVisuals[key]) continue;
        const label = translate(language, { id: `ui.theme.visual.${key}` });
        detail.push(difference(`${label} ${expectedVisuals[key]}%`, `${label} ${observed.visuals[key]}%`));
      }

      if (observed.backgroundImage !== expectedBackground) detail.push(translate(language, { id: "diagnostic.theme.background.mismatch" }));
      if (observed.backgroundMode === null) detail.push(translate(language, { id: "diagnostic.theme.background.mode.unobserved" }));
      else if (observed.backgroundMode !== appearance.backgroundMode) detail.push(difference(translate(language, { id: `ui.theme.background.mode.${appearance.backgroundMode}` }), translate(language, { id: `ui.theme.background.mode.${observed.backgroundMode}` })));

      throw new ApplicationFailure({ id: "error.appearance.projection" }, detail.join("\n"));
    }
    if (projectedAppearance?.revision === projectionRevision) return false;

    const backgroundChanged = (projectedAppearance?.backgroundImage ?? null) !== observed.backgroundImage;
    const gif = backgroundChanged && observed.backgroundImage !== null ? readBackgroundGif?.(observed.backgroundImage) ?? null : null;

    if (projectedAppearance?.language !== language) append({ id: `log.appearance.language.applied.${language}` });
    if (projectedAppearance?.theme !== resolvedTheme || (projectedMode !== appearance.theme && (appearance.theme === "dark" || appearance.theme === "light"))) append({ id: `log.appearance.theme.applied.${resolvedTheme}` });
    if (appearance.theme === "system" && projectedMode !== "system") append({ id: "log.appearance.theme.system.applied" });
    if (appearance.theme === "scheduled" && (projectedMode !== "scheduled" || !projectedSchedule || !sameThemeSchedule(projectedSchedule, appearance.themeSchedule))) append({ id: "log.appearance.theme.scheduled.applied" });
    if (appearance.theme === "custom" && projectedMode !== "custom") append({ id: "log.appearance.theme.custom.applied" });

    if (appearance.theme === "custom" && !appearance.highContrast) {
      for (const message of themeColorMessages(projectedMode === "custom" && !projectedAppearance?.highContrast ? projectedAppearance?.colors ?? EMPTY_THEME_COLORS : EMPTY_THEME_COLORS, observed.colors, "applied")) append(message);
    }

    if ((projectedAppearance?.highContrast ?? false) !== observed.highContrast) append({ id: `log.appearance.contrast.${observed.highContrast ? "enabled" : "disabled"}.applied` });

    if (!observed.highContrast) {
      const previousVisuals = projectedAppearance?.visuals ?? DEFAULT_THEME_VISUALS;
      const applicable = observed.backgroundImage === null ? { ...observed.visuals, backgroundBrightness: previousVisuals.backgroundBrightness, backgroundBlur: previousVisuals.backgroundBlur } : observed.visuals;
      for (const message of themeVisualMessages(previousVisuals, applicable, "applied")) append(message);

      if (backgroundChanged) append(observed.backgroundImage === null ? { id: "log.appearance.background.cleared" } : backgroundImageMessage(gif, "applied"));
      if (observed.backgroundImage !== null && ((projectedAppearance?.backgroundMode ?? DEFAULT_BACKGROUND_MODE) !== observed.backgroundMode || projectedAppearance?.backgroundImage === null)) append({ id: `log.appearance.background.mode.${appearance.backgroundMode}.applied` });
    }

    if (appearance.themePresets.selected !== null && appearance.themePresets.selected !== projectedPreset) append({ id: "log.theme.preset.applied" });

    projectedPreset = appearance.themePresets.selected;
    projectedSchedule = appearance.theme === "scheduled" ? appearance.themeSchedule : null;
    projectedMode = appearance.theme;
    projectedAppearance = observed;
    return true;
  }

  return confirmAppearance;
}
