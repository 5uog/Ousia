/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const DECIMAL_DISPLAY = Object.freeze({ minusSign: "−", decimalSeparator: ".", groupSeparator: ",", spaceSeparator: " ", negativeTriangle: "△", plusSign: "+", zeroDash: "–", fixedZero: "0.00" });
export const DISPLAY_DECIMAL_PATTERN = /^(-?)([0-9]+)(?:\.([0-9]+))?(?:[eE]([+-]?[0-9]+))?$/u;
export const FINITE_EXPONENT = Object.freeze({ minimum: Math.floor(Math.log10(Number.MIN_VALUE)), maximum: Math.floor(Math.log10(Number.MAX_VALUE)) });
export const SCIENTIFIC_DISPLAY = Object.freeze({ upperExponent: 9, lowerExponent: -6, fractionDigits: 5, marker: "e" });
