/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_FONT, isBaseFontSize } from "../../config/settings/interface";
import type { InterfaceObservation, InterfaceValues } from "../../config/settings/interface";
import { desktop } from "./transport";

const FONT_SIZE_PROPERTY = "--ui-base-font-size";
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

export function projectInterface(root: HTMLElement, values: InterfaceValues, families: readonly string[] | null): InterfaceObservation["values"] {
  let uiScale: number | null = null;
  try {
    uiScale = desktop.projectUiScale(values.uiScale);
  } catch {
    // Report the unconfirmed value through the same revision-bound observation.
  }

  root.style.setProperty(FONT_SIZE_PROPERTY, `${values.fontSize}px`);
  const size = Number.parseFloat(getComputedStyle(root).fontSize);
  return { uiScale, fontFamily: projectFont(root, values.fontFamily, families), fontSize: isBaseFontSize(size) ? size : null };
}
