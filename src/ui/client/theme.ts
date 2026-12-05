/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { THEME_VISUAL_KEYS, THEME_VISUALS } from "../../config/settings/theme-visuals";
import type { ThemeVisuals } from "../../config/settings/theme-visuals";
import { EMPTY_THEME_COLORS, isThemeColor, THEME_COLOR_ROLES, themeColorProperty } from "../../config/settings/theme-colors";
import type { ThemeColorRole, ThemeColors } from "../../config/settings/theme-colors";
import type { Theme } from "../../config/settings/appearance";

const HIGH_CONTRAST_PROPERTY = "--theme-high-contrast";
const HIGH_CONTRAST_ENABLED = 1;

const RGB_CHANNELS = 3;
const HEX_RADIX = 16;
const HEX_CHANNEL_LENGTH = 2;
const RGB_MAX = 255;

function defaultHex(value: unknown): string | undefined {
  if (isThemeColor(value)) return value.toLowerCase();
  if (typeof value !== "string") return undefined;
  if (/^#[0-9a-f]{3}$/iu.test(value)) return `#${[...value.slice(1)].map((character) => character.repeat(HEX_CHANNEL_LENGTH)).join("")}`.toLowerCase();
  const channels = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/iu.exec(value)?.slice(1, 1 + RGB_CHANNELS).map(Number);
  if (!channels || channels.length !== RGB_CHANNELS || channels.some((channel) => channel > RGB_MAX)) return undefined;

  return `#${channels.map((channel) => channel.toString(HEX_RADIX).padStart(HEX_CHANNEL_LENGTH, "0")).join("")}`;
}

export function readThemeDefaults(root: HTMLElement): Readonly<Record<Theme, ThemeColors>> {
  const sample = root.ownerDocument.createElement("span");
  sample.className = "theme-default-sample";
  sample.hidden = true;
  root.ownerDocument.body.append(sample);

  try {
    function read(base: Theme): ThemeColors {
      sample.dataset.theme = base;
      const style = getComputedStyle(sample);
      const defaults: Partial<Record<ThemeColorRole, string>> = {};
      for (const role of THEME_COLOR_ROLES) {
        const fallback = defaultHex(style.getPropertyValue(themeColorProperty(role, "theme-default")).trim());
        if (fallback !== undefined) defaults[role] = fallback;
      }
      return defaults;
    }

    return { dark: read("dark"), light: read("light") };
  } finally {
    sample.remove();
  }
}

export function projectTheme(root: HTMLElement, base: Theme, colors: ThemeColors = EMPTY_THEME_COLORS) {
  root.dataset.theme = base;
  for (const role of THEME_COLOR_ROLES) {
    const property = themeColorProperty(role, "custom");
    const color = colors[role];
    if (isThemeColor(color)) root.style.setProperty(property, color);
    else root.style.removeProperty(property);
  }

  const style = getComputedStyle(root);
  const observed: Partial<Record<ThemeColorRole, string>> = {};
  for (const role of THEME_COLOR_ROLES) {
    const custom = style.getPropertyValue(themeColorProperty(role, "custom")).trim();
    if (custom) observed[role] = style.getPropertyValue(themeColorProperty(role, "theme")).trim();
  }

  return { theme: style.colorScheme as Theme, colors: observed };
}

export function projectThemeVisuals(root: HTMLElement, values: ThemeVisuals): ThemeVisuals {
  for (const key of THEME_VISUAL_KEYS) root.style.setProperty(THEME_VISUALS[key].property, String(values[key]));

  const style = getComputedStyle(root);
  return Object.fromEntries(THEME_VISUAL_KEYS.map((key) => [key, Number(style.getPropertyValue(THEME_VISUALS[key].property).trim())])) as ThemeVisuals;
}

export function readHighContrast(root: HTMLElement): boolean {
  return Number(getComputedStyle(root).getPropertyValue(HIGH_CONTRAST_PROPERTY).trim()) === HIGH_CONTRAST_ENABLED;
}
