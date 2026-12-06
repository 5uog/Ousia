/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_FONT, DEFAULT_NUMERIC_FONT, isBaseFontSize, isUiDensity, numericFontFamily } from "../../../config/settings/interface/interface";
import type { InterfaceObservation, InterfaceValues } from "../../../config/settings/interface/interface";
import { INTERFACE_PROPERTIES, NUMERIC_FONT_VARIANTS } from "../../../config/ui/presentation/interface";
import { desktop } from "../state/transport";

function quotedFamily(family: string) {
  return `"${family.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

function projectFont(root: HTMLElement, requested: string, families: readonly string[] | null): string | null {
  if (requested === DEFAULT_FONT || !families?.includes(requested)) {
    root.style.removeProperty(INTERFACE_PROPERTIES.fontFamily);
    return requested === DEFAULT_FONT ? DEFAULT_FONT : null;
  }

  const family = quotedFamily(requested);
  root.style.setProperty(INTERFACE_PROPERTIES.fontFamily, `${family}, var(${INTERFACE_PROPERTIES.defaultFont})`);
  return getComputedStyle(root).fontFamily.startsWith(family) || getComputedStyle(root).fontFamily.startsWith(`${requested},`) ? requested : null;
}

function projectNumericFont(root: HTMLElement, requested: string, families: readonly string[] | null): string | null {
  if (requested === DEFAULT_NUMERIC_FONT) {
    root.style.removeProperty(INTERFACE_PROPERTIES.numericFont);
    root.style.removeProperty(INTERFACE_PROPERTIES.numericVariant);
    return DEFAULT_NUMERIC_FONT;
  }

  const family = numericFontFamily(requested);
  if (family !== null && !families?.includes(family)) {
    root.style.removeProperty(INTERFACE_PROPERTIES.numericFont);
    root.style.removeProperty(INTERFACE_PROPERTIES.numericVariant);
    return null;
  }

  const font = family !== null ? `${quotedFamily(family)}, var(${INTERFACE_PROPERTIES.defaultFont})` : requested === "monospace" ? `var(${INTERFACE_PROPERTIES.monospaceFont})` : `var(${INTERFACE_PROPERTIES.defaultFont})`;
  root.style.setProperty(INTERFACE_PROPERTIES.numericFont, font);
  root.style.setProperty(INTERFACE_PROPERTIES.numericVariant, requested === "proportional" ? NUMERIC_FONT_VARIANTS.proportional : NUMERIC_FONT_VARIANTS.tabular);
  return getComputedStyle(root).getPropertyValue(INTERFACE_PROPERTIES.numericFont).trim() ? requested : null;
}

export function projectInterface(root: HTMLElement, values: InterfaceValues, families: readonly string[] | null): InterfaceObservation["values"] {
  let uiScale: number | null = null;
  try {
    uiScale = desktop.projectUiScale(values.uiScale);
  } catch {
    // Report the unconfirmed value through the same revision-bound observation.
  }

  root.style.setProperty(INTERFACE_PROPERTIES.fontSize, `${values.fontSize}px`);
  root.dataset.density = values.density;
  const style = getComputedStyle(root);
  const size = Number.parseFloat(style.fontSize);
  const density = style.getPropertyValue(INTERFACE_PROPERTIES.density).trim();
  return { uiScale, fontFamily: projectFont(root, values.fontFamily, families), fontSize: isBaseFontSize(size) ? size : null, numericFont: projectNumericFont(root, values.numericFont, families), density: isUiDensity(density) ? density : null };
}
