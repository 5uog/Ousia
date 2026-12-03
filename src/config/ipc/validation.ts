/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { CONTRACT_VERSION } from "./channels";
import type { Operation, Request } from "./contract";
import { exactRecord } from "../shared/validation";
import { LANGUAGES, THEMES } from "../settings/appearance";
import { GIF_LIMITS, ICON_CHOICES, MAX_PNG_DATA_URL_LENGTH, PNG_DATA_URL_PREFIX } from "../settings/application-icons";
import { isCrop } from "../settings/icon-crop";
import { isPage } from "../ui/navigation";

export function isAppearance(value: unknown): boolean {
  return exactRecord(value, ["language", "theme", "showTaskbar"]) && typeof value.showTaskbar === "boolean" && LANGUAGES.some((language) => language === value.language) && THEMES.some((theme) => theme === value.theme);
}
function isIconCommand(input: unknown): boolean {
  if (exactRecord(input, ["action", "selection"]) && input.action === "select") return ICON_CHOICES.some((choice) => choice === input.selection);
  if (!exactRecord(input, ["action", "pngDataUrl", "animation"]) || input.action !== "save" || typeof input.pngDataUrl !== "string" || input.pngDataUrl.length > MAX_PNG_DATA_URL_LENGTH || !input.pngDataUrl.startsWith(PNG_DATA_URL_PREFIX)) return false;
  const animation = input.animation;
  if (animation === null) return true;
  return exactRecord(animation, ["data", "name", "frame", "crop", "playSidebar"]) && animation.data instanceof ArrayBuffer && animation.data.byteLength > 0 && animation.data.byteLength <= GIF_LIMITS.maxSourceBytes && typeof animation.name === "string" && animation.name.length > 0 && animation.name.length <= GIF_LIMITS.maxNameLength && typeof animation.frame === "number" && Number.isSafeInteger(animation.frame) && animation.frame >= 0 && isCrop(animation.crop) && typeof animation.playSidebar === "boolean";
}
export function isRequest<K extends Operation>(operation: K, value: unknown): value is Request<K> {
  if (!exactRecord(value, ["version", "input"]) || value.version !== CONTRACT_VERSION) return false;
  switch (operation) {
    case "appearance": return isAppearance(value.input);
    case "applicationIcon": return isIconCommand(value.input);
    case "navigate": return isPage(value.input);
    default: return value.input === null;
  }
}
