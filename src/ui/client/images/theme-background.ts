/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { projectStyleProperty, projectAttribute } from "../layout/dom-projection";
import { BACKGROUND_MODE_LAYOUTS, BACKGROUND_MODE_PROPERTIES, BACKGROUND_MODES, BACKGROUND_PSEUDO_ELEMENT, THEME_BACKGROUND_ATTRIBUTE, THEME_BACKGROUND_PROPERTY } from "../../../config/settings/theme/theme-background";
import type { ThemeBackgroundEdit, BackgroundMode } from "../../../config/settings/theme/theme-background";
import type { BackgroundProjection } from "./appearance-image";
import { sendBinary } from "./binary-transfer";
import { desktop } from "../state/transport";

export function sendThemeBackground(expectedRevision: number, edit: ThemeBackgroundEdit) {
  const { data, ...settings } = edit;
  if (!(data instanceof ArrayBuffer)) return desktop.saveThemeBackground({ expectedRevision, data, ...settings });

  return sendBinary(data, "themeBackground", expectedRevision, desktop.uploadThemeBackground, (reference) => desktop.saveThemeBackground({ expectedRevision, data: reference, ...settings }));
}

export function projectBackground(root: HTMLElement, asset: BackgroundProjection | null, mode: BackgroundMode) {
  if (asset === null) projectStyleProperty(root.style, THEME_BACKGROUND_PROPERTY, null);
  else projectStyleProperty(root.style, THEME_BACKGROUND_PROPERTY, `url("${asset.url}")`);

  projectAttribute(root, THEME_BACKGROUND_ATTRIBUTE, asset === null ? null : "true");

  const layout = BACKGROUND_MODE_LAYOUTS[mode];
  projectStyleProperty(root.style, BACKGROUND_MODE_PROPERTIES.size, layout.size);
  projectStyleProperty(root.style, BACKGROUND_MODE_PROPERTIES.repeat, layout.repeat);
}

export function observeBackground(root: HTMLElement, asset: BackgroundProjection | null) {
  const projected = getComputedStyle(root.ownerDocument.body, BACKGROUND_PSEUDO_ELEMENT);
  const backgroundMode = BACKGROUND_MODES.find((candidate) => {
    const { size, repeat } = BACKGROUND_MODE_LAYOUTS[candidate];
    return projected.backgroundSize === size && projected.backgroundRepeat === repeat;
  }) ?? null;

  return { backgroundImage: asset && projected.backgroundImage.includes(asset.url) ? asset.id : null, backgroundMode };
}
