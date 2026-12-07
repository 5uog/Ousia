/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export function projectStyleProperty(style: CSSStyleDeclaration, property: string, value: string): void {
  if (style.getPropertyValue(property) !== value) style.setProperty(property, value);
}

export function projectPixelLength(style: CSSStyleDeclaration, property: string, length: number): void {
  projectStyleProperty(style, property, `${length}px`);
}
