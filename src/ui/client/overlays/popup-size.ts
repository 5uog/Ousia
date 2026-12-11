/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export function popupOuterHeight(element: HTMLElement): number {
  return element.scrollHeight + element.offsetHeight - element.clientHeight;
}
