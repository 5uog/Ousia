/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const SPLASH_ASSET_SIGNATURE = Object.freeze(Array.from(new TextEncoder().encode("OusiaSP1")));
export const SPLASH_ASSET_HEADER_BYTES = SPLASH_ASSET_SIGNATURE.length + Uint32Array.BYTES_PER_ELEMENT;
export const JSON_ESCAPE_BYTES_PER_CHARACTER = 6;
