/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export function displayedSuggestions<T>(candidates: readonly T[], limit: number | null): readonly T[] {
  return limit === null ? candidates : candidates.slice(0, limit);
}
