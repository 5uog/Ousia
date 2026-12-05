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
export const THEME_TRANSFER = Object.freeze({ version: 1, extension: "json", fileSuffix: "-theme.json", metadataBytes: 64 * 1024, maxEncodedImage: Math.ceil(THEME_IMAGE_LIMITS.bytes / BASE64.bytesPerGroup) * BASE64.charactersPerGroup });
export const THEME_TRANSFER_MAX_BYTES = THEME_TRANSFER.maxEncodedImage + THEME_TRANSFER.metadataBytes;
export type ThemeTransferCommand = Readonly<{
  expectedRevision: number;
  id: string | null
}>;
export type ThemeTransfer = Readonly<{
  version: typeof THEME_TRANSFER.version;
  name: string;
  definition: ThemeDefinition;
  backgroundPng: string | null
}>;

export function isThemeTransferCommand(value: unknown): value is ThemeTransferCommand {
  return exactRecord(value, ["expectedRevision", "id"]) && isNonnegativeInteger(value.expectedRevision) && (value.id === null || (typeof value.id === "string" && FILE_ID_PATTERN.test(value.id)));
}

export function isThemeTransfer(value: unknown): value is ThemeTransfer {
  return exactRecord(value, ["version", "name", "definition", "backgroundPng"]) && value.version === THEME_TRANSFER.version && isPresetName(value.name) && isThemeDefinition(value.definition) && value.definition.backgroundImage === null && (value.backgroundPng === null || (typeof value.backgroundPng === "string" && value.backgroundPng.length > 0 && value.backgroundPng.length <= THEME_TRANSFER.maxEncodedImage && /^[A-Za-z0-9+/]+={0,2}$/u.test(value.backgroundPng)));
}
