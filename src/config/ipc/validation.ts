/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { CONTRACT_VERSION } from "./channels";
import type { Operation, Request } from "./contract";
import { exactRecord } from "../shared/validation";
import { LANGUAGES, THEMES } from "../settings/appearance";
import { isPage } from "../ui/navigation";

export function isAppearance(value: unknown): boolean {
  return exactRecord(value, ["language", "theme", "showTaskbar"]) && typeof value.showTaskbar === "boolean" && LANGUAGES.some((language) => language === value.language) && THEMES.some((theme) => theme === value.theme);
}
export function isRequest<K extends Operation>(operation: K, value: unknown): value is Request<K> {
  if (!exactRecord(value, ["version", "input"]) || value.version !== CONTRACT_VERSION) return false;
  switch (operation) {
    case "appearance": return isAppearance(value.input);
    case "navigate": return isPage(value.input);
    default: return value.input === null;
  }
}
