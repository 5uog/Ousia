/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { projectStyleProperty, projectAttribute } from "../presentation/style-projection";
import { DEFAULT_FONT, DEFAULT_NUMERIC_FONT, isBaseFontSize, isUiDensity, numericFontFamily } from "../../../config/settings/interface/interface";
import type { InterfaceObservation, InterfaceValues } from "../../../config/settings/interface/interface";
import { INTERFACE_PROPERTIES, NUMERIC_FONT_VARIANTS } from "../../../config/ui/presentation/interface";
import { desktop } from "../state/transport";

function quotedFamily(family: string) {
  return `"${family.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;
}

function projectFont(root: HTMLElement, requested: string, families: readonly string[] | null): string | null {
  if (requested === DEFAULT_FONT || !families?.includes(requested)) {
    projectStyleProperty(root.style, INTERFACE_PROPERTIES.fontFamily, null);
    return requested === DEFAULT_FONT ? DEFAULT_FONT : null;
  }

  const family = quotedFamily(requested);
  projectStyleProperty(root.style, INTERFACE_PROPERTIES.fontFamily, `${family}, var(${INTERFACE_PROPERTIES.defaultFont})`);
  return requested;
}

function projectNumericFont(root: HTMLElement, requested: string, families: readonly string[] | null): string | null {
  if (requested === DEFAULT_NUMERIC_FONT) {
    projectStyleProperty(root.style, INTERFACE_PROPERTIES.numericFont, null);
    projectStyleProperty(root.style, INTERFACE_PROPERTIES.numericVariant, null);
    return DEFAULT_NUMERIC_FONT;
  }

  const family = numericFontFamily(requested);
  if (family !== null && !families?.includes(family)) {
    projectStyleProperty(root.style, INTERFACE_PROPERTIES.numericFont, null);
    projectStyleProperty(root.style, INTERFACE_PROPERTIES.numericVariant, null);
    return null;
  }

  const font = family !== null ? `${quotedFamily(family)}, var(${INTERFACE_PROPERTIES.defaultFont})` : requested === "monospace" ? `var(${INTERFACE_PROPERTIES.monospaceFont})` : `var(${INTERFACE_PROPERTIES.defaultFont})`;
  projectStyleProperty(root.style, INTERFACE_PROPERTIES.numericFont, font);
  projectStyleProperty(root.style, INTERFACE_PROPERTIES.numericVariant, requested === "proportional" ? NUMERIC_FONT_VARIANTS.proportional : NUMERIC_FONT_VARIANTS.tabular);
  return requested;
}

type InterfaceProjection = Readonly<{
  uiScale: number | null;
  font: string | null;
  numeric: string | null
}>;

export function projectInterface(root: HTMLElement, values: InterfaceValues, families: readonly string[] | null): InterfaceProjection {
  let uiScale: number | null = null;
  try {
    uiScale = desktop.projectUiScale(values.uiScale);
  } catch {
    // Report the unconfirmed value through the same revision-bound observation.
  }

  projectStyleProperty(root.style, INTERFACE_PROPERTIES.fontSize, `${values.fontSize}px`);
  const font = projectFont(root, values.fontFamily, families);
  const numeric = projectNumericFont(root, values.numericFont, families);
  return { uiScale, font, numeric };
}

export function projectInterfaceAttributes(root: HTMLElement, values: InterfaceValues): void {
  projectAttribute(root, "data-density", values.density);
}

export function observeInterface(style: CSSStyleDeclaration, { uiScale, font, numeric }: InterfaceProjection): InterfaceObservation["values"] {
  const size = Number.parseFloat(style.fontSize);
  const density = style.getPropertyValue(INTERFACE_PROPERTIES.density).trim();
  const fontFamily = font === null || font === DEFAULT_FONT ? font : style.fontFamily.startsWith(quotedFamily(font)) || style.fontFamily.startsWith(`${font},`) ? font : null;
  const numericFont = numeric === null || numeric === DEFAULT_NUMERIC_FONT ? numeric : style.getPropertyValue(INTERFACE_PROPERTIES.numericFont).trim() ? numeric : null;
  return { uiScale, fontFamily, fontSize: isBaseFontSize(size) ? size : null, numericFont, density: isUiDensity(density) ? density : null };
}
