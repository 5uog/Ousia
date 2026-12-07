/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export function projectStyleProperty(style: CSSStyleDeclaration, property: string, value: string | null): void {
  const current = style.getPropertyValue(property);
  if (value === null) {
    if (current !== "") style.removeProperty(property);
  } else if (current !== value) style.setProperty(property, value);
}

export function projectAttribute(element: Element, attribute: string, value: string | null): void {
  if (element.getAttribute(attribute) === value) return;

  if (value === null) element.removeAttribute(attribute);
  else element.setAttribute(attribute, value);
}

export function projectPixelLength(style: CSSStyleDeclaration, property: string, length: number): void {
  projectStyleProperty(style, property, `${length}px`);
}
