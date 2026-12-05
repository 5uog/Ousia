/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord, isNonnegativeInteger } from "../shared/validation";
import { FILE_ID_PATTERN } from "../storage/contract";
import { isPresetName, isThemeDefinition } from "./theme-presets";
import type { ThemeDefinition } from "./theme-presets";
import { THEME_IMAGE_LIMITS } from "./theme-background";

const BASE64 = Object.freeze({ bytesPerGroup: 3, charactersPerGroup: 4 });
const encodedLength = (bytes: number) => Math.ceil(bytes / BASE64.bytesPerGroup) * BASE64.charactersPerGroup;
export const THEME_TRANSFER = Object.freeze({ version: 1, gifVersion: 2, extension: "json", fileSuffix: "-theme.json", metadataBytes: 64 * 1024, maxEncodedImage: encodedLength(THEME_IMAGE_LIMITS.bytes), maxEncodedAsset: encodedLength(THEME_IMAGE_LIMITS.assetBytes) });
export const THEME_TRANSFER_MAX_BYTES = THEME_TRANSFER.maxEncodedAsset + THEME_TRANSFER.metadataBytes;
export type ThemeTransferCommand = Readonly<{
  expectedRevision: number;
  id: string | null
}>;
type ThemeTransferDefinition = Readonly<{
  name: string;
  definition: ThemeDefinition
}>;
export type ThemeTransfer = ThemeTransferDefinition & (Readonly<{
  version: typeof THEME_TRANSFER.version;
  backgroundPng: string | null
}> | Readonly<{
  version: typeof THEME_TRANSFER.gifVersion;
  backgroundAsset: string
}>);

export function isThemeTransferCommand(value: unknown): value is ThemeTransferCommand {
  return exactRecord(value, ["expectedRevision", "id"]) && isNonnegativeInteger(value.expectedRevision) && (value.id === null || (typeof value.id === "string" && FILE_ID_PATTERN.test(value.id)));
}

function isEncodedImage(value: unknown, maximum: number): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= maximum && /^[A-Za-z0-9+/]+={0,2}$/u.test(value);
}

export function isThemeTransfer(value: unknown): value is ThemeTransfer {
  const png = exactRecord(value, ["version", "name", "definition", "backgroundPng"]) && value.version === THEME_TRANSFER.version;
  const gif = exactRecord(value, ["version", "name", "definition", "backgroundAsset"]) && value.version === THEME_TRANSFER.gifVersion;
  if (!png && !gif) return false;

  if (!isPresetName(value.name) || !isThemeDefinition(value.definition) || value.definition.backgroundImage !== null) return false;
  return png ? value.backgroundPng === null || isEncodedImage(value.backgroundPng, THEME_TRANSFER.maxEncodedImage) : isEncodedImage(value.backgroundAsset, THEME_TRANSFER.maxEncodedAsset);
}

export function themeTransferImage(value: ThemeTransfer): string | null {
  return value.version === THEME_TRANSFER.version ? value.backgroundPng : value.backgroundAsset;
}
