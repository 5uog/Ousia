/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { CONTRACT_VERSION } from "./channels";
import type { Operation, Request } from "./contract";
import { exactRecord } from "../shared/validation";
import { isSplashMinimumSeconds, LANGUAGES, THEMES } from "../settings/appearance";
import { GIF_LIMITS, GIF_TRANSFER_CHUNK_BYTES, ICON_CHOICES, MAX_PNG_DATA_URL_LENGTH, PNG_DATA_URL_PREFIX } from "../settings/application-icons";
import { isCrop } from "../settings/icon-crop";
import { isPage } from "../ui/navigation";

export function isAppearance(value: unknown): boolean {
  return exactRecord(value, ["language", "theme", "showTaskbar", "showSplash", "splashMinimumSeconds"]) && typeof value.showTaskbar === "boolean" && typeof value.showSplash === "boolean" && isSplashMinimumSeconds(value.splashMinimumSeconds) && LANGUAGES.some((language) => language === value.language) && THEMES.some((theme) => theme === value.theme);
}
function isNonnegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
function isIconUpload(input: unknown): boolean {
  if (exactRecord(input, ["action"])) return input.action === "cancel";
  if (exactRecord(input, ["action", "byteLength"])) return input.action === "begin" && isNonnegativeInteger(input.byteLength) && input.byteLength > 0;
  return exactRecord(input, ["action", "offset", "data"]) && input.action === "append" && isNonnegativeInteger(input.offset) && input.data instanceof ArrayBuffer && input.data.byteLength > 0 && input.data.byteLength <= GIF_TRANSFER_CHUNK_BYTES;
}
function isIconRead(input: unknown): boolean {
  return exactRecord(input, ["revision", "offset"]) && isNonnegativeInteger(input.revision) && input.revision > 0 && isNonnegativeInteger(input.offset);
}
function isIconCommand(input: unknown): boolean {
  if (exactRecord(input, ["action", "selection"]) && input.action === "select") return ICON_CHOICES.some((choice) => choice === input.selection);
  if (!exactRecord(input, ["action", "pngDataUrl", "animation"]) || input.action !== "save" || typeof input.pngDataUrl !== "string" || input.pngDataUrl.length > MAX_PNG_DATA_URL_LENGTH || !input.pngDataUrl.startsWith(PNG_DATA_URL_PREFIX)) return false;
  const animation = input.animation;
  if (animation === null) return true;
  return exactRecord(animation, ["byteLength", "name", "frame", "crop", "playSidebar"]) && isNonnegativeInteger(animation.byteLength) && animation.byteLength > 0 && typeof animation.name === "string" && animation.name.length > 0 && animation.name.length <= GIF_LIMITS.maxNameLength && isNonnegativeInteger(animation.frame) && isCrop(animation.crop) && typeof animation.playSidebar === "boolean";
}
export function isRequest<K extends Operation>(operation: K, value: unknown): value is Request<K> {
  if (!exactRecord(value, ["version", "input"]) || value.version !== CONTRACT_VERSION) return false;
  switch (operation) {
    case "appearance": return isAppearance(value.input);
    case "applicationIcon": return isIconCommand(value.input);
    case "iconUpload": return isIconUpload(value.input);
    case "iconRead": return isIconRead(value.input);
    case "navigate": return isPage(value.input);
    default: return value.input === null;
  }
}
