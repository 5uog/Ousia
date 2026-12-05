/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_FONT, DEFAULT_NUMERIC_FONT, isBaseFontSize, isUiDensity, numericFontFamily } from "../../config/settings/interface";
import type { InterfaceObservation, InterfaceValues } from "../../config/settings/interface";
import { desktop } from "./transport";

const DENSITY_PROPERTY = "--ui-density-profile";
const FONT_SIZE_PROPERTY = "--ui-base-font-size";
const NUMERIC_FONT_PROPERTY = "--ui-numeric-font";
const NUMERIC_VARIANT_PROPERTY = "--ui-numeric-variant";
const FONT_PROPERTY = "--ui-selected-font";

function quotedFamily(family: string) {
  return `"${family.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

function projectFont(root: HTMLElement, requested: string, families: readonly string[] | null): string | null {
  if (requested === DEFAULT_FONT || !families?.includes(requested)) {
    root.style.removeProperty(FONT_PROPERTY);
    return requested === DEFAULT_FONT ? DEFAULT_FONT : null;
  }

  const family = quotedFamily(requested);
  root.style.setProperty(FONT_PROPERTY, `${family}, var(--ui-default-font)`);
  return getComputedStyle(root).fontFamily.startsWith(family) || getComputedStyle(root).fontFamily.startsWith(`${requested},`) ? requested : null;
}

function projectNumericFont(root: HTMLElement, requested: string, families: readonly string[] | null): string | null {
  if (requested === DEFAULT_NUMERIC_FONT) {
    root.style.removeProperty(NUMERIC_FONT_PROPERTY);
    root.style.removeProperty(NUMERIC_VARIANT_PROPERTY);
    return DEFAULT_NUMERIC_FONT;
  }

  const family = numericFontFamily(requested);
  if (family !== null && !families?.includes(family)) {
    root.style.removeProperty(NUMERIC_FONT_PROPERTY);
    root.style.removeProperty(NUMERIC_VARIANT_PROPERTY);
    return null;
  }

  const font = family !== null ? `${quotedFamily(family)}, var(--ui-default-font)` : requested === "monospace" ? "var(--font-family-monospace)" : "var(--ui-default-font)";
  root.style.setProperty(NUMERIC_FONT_PROPERTY, font);
  root.style.setProperty(NUMERIC_VARIANT_PROPERTY, requested === "proportional" ? "proportional-nums" : "tabular-nums");
  return getComputedStyle(root).getPropertyValue(NUMERIC_FONT_PROPERTY).trim() ? requested : null;
}

export function projectInterface(root: HTMLElement, values: InterfaceValues, families: readonly string[] | null): InterfaceObservation["values"] {
  let uiScale: number | null = null;
  try {
    uiScale = desktop.projectUiScale(values.uiScale);
  } catch {
    // Report the unconfirmed value through the same revision-bound observation.
  }

  root.style.setProperty(FONT_SIZE_PROPERTY, `${values.fontSize}px`);
  root.dataset.density = values.density;
  const style = getComputedStyle(root);
  const size = Number.parseFloat(style.fontSize);
  const density = style.getPropertyValue(DENSITY_PROPERTY).trim();
  return { uiScale, fontFamily: projectFont(root, values.fontFamily, families), fontSize: isBaseFontSize(size) ? size : null, numericFont: projectNumericFont(root, values.numericFont, families), density: isUiDensity(density) ? density : null };
}
