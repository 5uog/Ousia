/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { ParameterlessMessageId } from "../shared/messages/types";
import assets from "../app/data/assets.json";

export const PAGES = [
  { id: "jobs", label: "ui.jobs", icon: "export" },
  { id: "logs", label: "ui.logs", icon: "logs" },
  { id: "settings", label: "ui.settings", icon: "settings" }
] as const satisfies readonly {
  id: string;
  label: ParameterlessMessageId;
  icon: keyof typeof assets
}[];
export type Page = (typeof PAGES)[number]["id"];

export const DEFAULT_PAGE: Page = "settings";
export const LOG_PAGE: Page = "logs";

export function isPage(value: unknown): value is Page {
  return PAGES.some(({ id }) => value === id);
}
