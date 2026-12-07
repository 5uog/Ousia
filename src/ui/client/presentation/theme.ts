/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { projectStyleProperty, projectAttribute } from "./style-projection";
import { HIGH_CONTRAST_PROJECTION, THEME_VISUAL_KEYS, THEME_VISUALS } from "../../../config/settings/theme/theme-visuals";
import type { ThemeVisuals } from "../../../config/settings/theme/theme-visuals";
import { EMPTY_THEME_COLORS, isThemeColor, RGB_FORMAT, THEME_COLOR_ROLES, themeColorProperty } from "../../../config/settings/theme/theme-colors";
import type { ThemeColorRole, ThemeColors } from "../../../config/settings/theme/theme-colors";
import type { Theme } from "../../../config/settings/appearance/appearance";

function defaultHex(value: unknown): string | undefined {
  if (isThemeColor(value)) return value.toLowerCase();
  if (typeof value !== "string") return undefined;
  if (/^#[0-9a-f]{3}$/iu.test(value)) return `#${[...value.slice(1)].map((character) => character.repeat(RGB_FORMAT.channelLength)).join("")}`.toLowerCase();
  const channels = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/iu.exec(value)?.slice(1, 1 + RGB_FORMAT.channels).map(Number);
  if (!channels || channels.length !== RGB_FORMAT.channels || channels.some((channel) => channel > RGB_FORMAT.channelMax)) return undefined;

  return `#${channels.map((channel) => channel.toString(RGB_FORMAT.radix).padStart(RGB_FORMAT.channelLength, "0")).join("")}`;
}

export function readThemeDefaults(root: HTMLElement): Readonly<Record<Theme, ThemeColors>> {
  const sample = root.ownerDocument.createElement("span");
  sample.className = "theme-default-sample";
  sample.hidden = true;
  root.ownerDocument.body.append(sample);

  try {
    function read(base: Theme): ThemeColors {
      projectAttribute(sample, "data-theme", base);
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
  projectAttribute(root, "data-theme", base);
  for (const role of THEME_COLOR_ROLES) {
    const property = themeColorProperty(role, "custom");
    const color = colors[role];
    if (isThemeColor(color)) projectStyleProperty(root.style, property, color);
    else projectStyleProperty(root.style, property, null);
  }
}

export function observeTheme(style: CSSStyleDeclaration) {
  const observed: Partial<Record<ThemeColorRole, string>> = {};
  for (const role of THEME_COLOR_ROLES) {
    const custom = style.getPropertyValue(themeColorProperty(role, "custom")).trim();
    if (custom) observed[role] = style.getPropertyValue(themeColorProperty(role, "theme")).trim();
  }

  return { theme: style.colorScheme as Theme, colors: observed };
}

export function projectThemeVisuals(root: HTMLElement, values: ThemeVisuals): void {
  for (const key of THEME_VISUAL_KEYS) projectStyleProperty(root.style, THEME_VISUALS[key].property, String(values[key]));
}

export function observeThemeVisuals(style: CSSStyleDeclaration): ThemeVisuals {
  return Object.fromEntries(THEME_VISUAL_KEYS.map((key) => [key, Number(style.getPropertyValue(THEME_VISUALS[key].property).trim())])) as ThemeVisuals;
}

export function readHighContrast(style: CSSStyleDeclaration): boolean {
  return Number(style.getPropertyValue(HIGH_CONTRAST_PROJECTION.property).trim()) === HIGH_CONTRAST_PROJECTION.enabled;
}
