/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { THEME_VISUAL_KEYS } from "../theme/theme-visuals";
import type { ThemeVisuals } from "../theme/theme-visuals";
import { THEME_COLOR_ROLES } from "../theme/theme-colors";
import type { ThemeColors } from "../theme/theme-colors";
import { sameThemeSchedule, scheduleParameters } from "../theme/theme-schedule";
import type { Appearance } from "./appearance";
import type { LogId, Message, ThemeColorLabel } from "../../shared/messages/types";
import type { BackgroundGifSelection } from "../theme/theme-background";
import { DESKTOP_PLATFORMS } from "../../../constants/desktop-platform";

export function appearanceMessages(previous: Appearance, value: Appearance, platform: string, gif: BackgroundGifSelection | null = null): Message<LogId>[] {
  const messages: Message<LogId>[] = [];
  if (previous.language !== value.language) messages.push({ id: `log.appearance.language.${value.language}` });

  if (previous.theme !== value.theme) messages.push({ id: `log.appearance.theme.${value.theme}` });
  messages.push(...themeColorMessages(previous.customTheme.colors, value.customTheme.colors, "saved"));
  if (previous.customTheme.base !== value.customTheme.base) messages.push({ id: `log.appearance.custom.base.${value.customTheme.base}` });
  if (!sameThemeSchedule(previous.themeSchedule, value.themeSchedule)) messages.push({ id: "log.appearance.schedule.saved", params: scheduleParameters(value.themeSchedule) });

  if (previous.showTaskbar !== value.showTaskbar) {
    const presence = platform === DESKTOP_PLATFORMS.mac ? "dock" : platform === DESKTOP_PLATFORMS.linux ? "minimized" : "taskbar";
    messages.push({ id: `log.appearance.${presence}.${value.showTaskbar ? "enabled" : "disabled"}` });
  }

  if (previous.splashSize.width !== value.splashSize.width || previous.splashSize.height !== value.splashSize.height) messages.push({ id: "log.splash.size.saved", params: value.splashSize });
  if (previous.splashImage !== value.splashImage) messages.push({ id: value.splashImage === null ? "log.splash.image.removed" : "log.splash.image.saved" });
  if (previous.splashBackgroundMode !== value.splashBackgroundMode) messages.push({ id: `log.splash.background.${value.splashBackgroundMode}.saved` });
  if (previous.splashBackgroundColor !== value.splashBackgroundColor) messages.push({
    id: "log.splash.background.color.value",
    params: { value: value.splashBackgroundColor }
  });
  if (previous.splashBackgroundImage !== value.splashBackgroundImage) messages.push({ id: value.splashBackgroundImage === null ? "log.splash.background.image.removed" : "log.splash.background.asset.saved" });

  if (previous.splashGifSpeed !== value.splashGifSpeed) messages.push({
    id: "log.splash.gif.speed.saved",
    params: { value: value.splashGifSpeed }
  });
  if (previous.splashGifRepetition !== value.splashGifRepetition) messages.push(typeof value.splashGifRepetition === "number" ? {
    id: "log.splash.gif.repetition.count.saved",
    params: { count: value.splashGifRepetition }
  } : { id: `log.splash.gif.repetition.${value.splashGifRepetition}.saved` });

  if (previous.showSplash !== value.showSplash) messages.push({ id: `log.appearance.splash.${value.showSplash ? "enabled" : "disabled"}` });
  if (previous.splashMinimumSeconds !== value.splashMinimumSeconds) messages.push({
    id: "log.appearance.duration",
    params: { previous: previous.splashMinimumSeconds, current: value.splashMinimumSeconds }
  });
  if (previous.playSplashGif !== value.playSplashGif) messages.push({ id: `log.appearance.gif.${value.playSplashGif ? "enabled" : "disabled"}` });

  if (previous.backgroundImage !== value.backgroundImage) messages.push(value.backgroundImage === null ? { id: "log.appearance.background.removed" } : backgroundImageMessage(gif, "saved"));
  if (previous.backgroundMode !== value.backgroundMode) messages.push({ id: `log.appearance.background.mode.${value.backgroundMode}.saved` });

  if (previous.highContrast !== value.highContrast) messages.push({ id: `log.appearance.contrast.${value.highContrast ? "enabled" : "disabled"}.saved` });
  messages.push(...themeVisualMessages(previous.visuals, value.visuals, "saved"));

  return messages;
}

export function backgroundImageMessage(gif: BackgroundGifSelection | null, phase: "saved" | "applied"): Message<LogId> {
  if (!gif) return { id: `log.appearance.background.${phase}` };
  if (gif.animated) return { id: `log.appearance.background.gif.animated.${phase}` };

  return {
    id: `log.appearance.background.gif.still.${phase}`,
    params: { frame: gif.frame + 1 }
  };
}

export function themeColorMessages(previous: ThemeColors, current: ThemeColors, phase: "saved" | "applied"): Message<LogId>[] {
  const messages: Message<LogId>[] = [];
  for (const role of THEME_COLOR_ROLES) {
    const value = current[role];
    if (previous[role]?.toLowerCase() === value?.toLowerCase()) continue;

    const color: ThemeColorLabel = { id: `ui.log.color.${role}` };
    if (value === undefined) messages.push({
      id: `log.appearance.color.reset.${phase}`,
      params: { color }
    });
    else messages.push({
      id: `log.appearance.color.${phase}`,
      params: { color, value }
    });
  }

  return messages;
}

export function themeVisualMessages(previous: ThemeVisuals, current: ThemeVisuals, phase: "saved" | "applied"): Message<LogId>[] {
  return THEME_VISUAL_KEYS.filter((key) => previous[key] !== current[key]).map((key) => ({
    id: `log.appearance.visual.${key}.${phase}`,
    params: { percent: current[key] }
  }));
}
