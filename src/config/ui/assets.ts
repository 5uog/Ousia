/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assets from "../app/data/assets.json";
import sounds from "../app/data/sounds.json";
import type { SoundId } from "../settings/notifications/sound";
import files from "../app/data/desktop-files.json";

export type Icon = keyof typeof assets;

export const LOGO_URL = `../${files.brand}`;

export function iconUrl(icon: Icon): string {
  return `../${files.assets}/${assets[icon]}.svg`;
}

export function soundUrl(id: SoundId): string {
  return `../${files.assets}/${sounds.directory}/${id}${sounds.extension}`;
}

export const ICON_EDITOR_PREVIEW_SIZE_PROPERTY = "--application-icon-preview-size";
