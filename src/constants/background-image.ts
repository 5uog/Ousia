/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const GIF_ASSET_SIGNATURE = Object.freeze(Array.from(new TextEncoder().encode("OusiaBG1")));
export const GIF_ASSET_FRAME_OFFSET = GIF_ASSET_SIGNATURE.length;
export const GIF_ASSET_PLAYBACK_OFFSET = GIF_ASSET_FRAME_OFFSET + Uint32Array.BYTES_PER_ELEMENT;
export const GIF_ASSET_HEADER_BYTES = GIF_ASSET_PLAYBACK_OFFSET + Uint8Array.BYTES_PER_ELEMENT;
export const GIF_ASSET_PLAYBACK = Object.freeze({ still: 0, animated: 1 });
