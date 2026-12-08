/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { Language } from "../../../config/settings/appearance/appearance";

export function formatHistoryTimestamp(timestamp: string, language: Language): string {
  return new Date(timestamp).toLocaleString(language);
}
