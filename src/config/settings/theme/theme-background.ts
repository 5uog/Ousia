/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ICON_CROP } from "../image/application-icon";
import { GIF_MIME } from "../../../constants/gif";
import { PNG_MIME, PNG_SIGNATURE, PNG_STRUCTURE } from "../../../constants/png";
import { inspectGif } from "../image/gif";
import { isBinaryReference } from "../image/binary-transfer";
import type { BinaryReference } from "../image/binary-transfer";
import type { GifMetadata } from "../image/application-icon";
import { UUID_PATTERN } from "../../../constants/identity";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import { BACKGROUND_VISUAL_KEYS, isThemeVisualValue } from "./theme-visuals";
import type { ThemeVisuals } from "./theme-visuals";

const GIF_ASSET_SIGNATURE = new TextEncoder().encode("OusiaBG1");
const GIF_ASSET_FRAME_OFFSET = GIF_ASSET_SIGNATURE.length;
const GIF_ASSET_PLAYBACK_OFFSET = GIF_ASSET_FRAME_OFFSET + Uint32Array.BYTES_PER_ELEMENT;
const GIF_ASSET_HEADER_BYTES = GIF_ASSET_PLAYBACK_OFFSET + Uint8Array.BYTES_PER_ELEMENT;
const GIF_ASSET_PLAYBACK = Object.freeze({ still: 0, animated: 1 });
export const DEFAULT_BACKGROUND_GIF_PLAYBACK = true;
export const BACKGROUND_PSEUDO_ELEMENT = "::after";
export const THEME_BACKGROUND_ATTRIBUTE = "data-theme-background";
export const THEME_BACKGROUND_PROPERTY = "--theme-background-image";
export const BACKGROUND_MODES = ["cover", "contain", "center", "repeat"] as const;
export type BackgroundMode = (typeof BACKGROUND_MODES)[number];
export const DEFAULT_BACKGROUND_MODE: BackgroundMode = "cover";
export const BACKGROUND_MODE_PROPERTIES = { size: "--theme-background-size", repeat: "--theme-background-repeat" } as const;

export const BACKGROUND_MODE_LAYOUTS = {
  cover: { size: "cover", repeat: "no-repeat" },
  contain: { size: "contain", repeat: "no-repeat" },
  center: { size: "auto", repeat: "no-repeat" },
  repeat: { size: "auto", repeat: "repeat" }
} as const satisfies Readonly<Record<BackgroundMode, {
  size: string;
  repeat: string
}>>;

export function isBackgroundMode(value: unknown): value is BackgroundMode {
  return BACKGROUND_MODES.some((mode) => mode === value);
}

export type ThemeBackground = string | null;
export const KEEP_THEME_BACKGROUND = "retain";
export type ThemeBackgroundEdit = Readonly<{
  data: ArrayBuffer | null | typeof KEEP_THEME_BACKGROUND;
  backgroundMode: BackgroundMode;
  visuals: Pick<ThemeVisuals, (typeof BACKGROUND_VISUAL_KEYS)[number]>
}>;
export type ThemeBackgroundChange = Omit<ThemeBackgroundEdit, "data"> & Readonly<{
  expectedRevision: number;
  data: BinaryReference | null | typeof KEEP_THEME_BACKGROUND
}>;
export type ThemeBackgroundAsset = Readonly<{
  id: string;
  byteLength: number
}>;
export type ThemeBackgroundRead = Readonly<{
  id: string;
  offset: number
}>;

export function isThemeBackground(value: unknown): value is ThemeBackground {
  return value === null || (typeof value === "string" && UUID_PATTERN.test(value));
}

export function isThemeBackgroundChange(value: unknown): value is ThemeBackgroundChange {
  if (!exactRecord(value, ["expectedRevision", "data", "backgroundMode", "visuals"]) || !isNonnegativeInteger(value.expectedRevision) || !isBackgroundMode(value.backgroundMode)) return false;
  const { data, visuals } = value;

  return (data === KEEP_THEME_BACKGROUND || data === null || isBinaryReference(data)) && exactRecord(visuals, BACKGROUND_VISUAL_KEYS) && BACKGROUND_VISUAL_KEYS.every((key) => isThemeVisualValue(key, visuals[key]));
}

export function themeImageDimensions(data: ArrayBuffer): Readonly<{
  width: number;
  height: number
}> | null {
  if (data.byteLength < PNG_STRUCTURE.minimumBytes) return null;

  const bytes = new Uint8Array(data);
  const view = new DataView(data);
  if (!PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) return null;

  const header = PNG_SIGNATURE.length + PNG_STRUCTURE.chunkHeaderBytes;
  if (view.getUint32(PNG_SIGNATURE.length) !== PNG_STRUCTURE.header.bytes || String.fromCharCode(...bytes.subarray(PNG_SIGNATURE.length + PNG_STRUCTURE.chunk.lengthBytes, header)) !== PNG_STRUCTURE.header.type) return null;

  const width = view.getUint32(header + PNG_STRUCTURE.header.widthOffset);
  const height = view.getUint32(header + PNG_STRUCTURE.header.heightOffset);
  return width > 0 && height > 0 && width * height <= ICON_CROP.maxSourcePixels ? { width, height } : null;
}

export type BackgroundGifSelection = Readonly<{
  frame: number;
  animated: boolean
}>;
export type BackgroundGif = BackgroundGifSelection & Readonly<{
  data: ArrayBuffer;
  metadata: GifMetadata
}>;

export type BackgroundImageSource = Readonly<{
  mime: typeof PNG_MIME;
  data: ArrayBuffer
}> | (BackgroundGif & Readonly<{
  mime: typeof GIF_MIME
}>);

export function encodeBackgroundGif(data: ArrayBuffer, frame: number, animated: boolean): ArrayBuffer | null {
  const metadata = inspectGif(new Uint8Array(data));
  if (!metadata || !isNonnegativeInteger(frame) || frame >= metadata.frameCount || (animated && metadata.frameCount <= 1)) return null;

  const asset = new Uint8Array(GIF_ASSET_HEADER_BYTES + data.byteLength);
  asset.set(GIF_ASSET_SIGNATURE);
  const header = new DataView(asset.buffer);
  header.setUint32(GIF_ASSET_FRAME_OFFSET, frame);
  header.setUint8(GIF_ASSET_PLAYBACK_OFFSET, animated ? GIF_ASSET_PLAYBACK.animated : GIF_ASSET_PLAYBACK.still);
  asset.set(new Uint8Array(data), GIF_ASSET_HEADER_BYTES);
  return asset.buffer;
}

export function decodeBackgroundAsset(data: ArrayBuffer): BackgroundImageSource | null {
  if (themeImageDimensions(data)) return { mime: PNG_MIME, data };
  if (data.byteLength <= GIF_ASSET_HEADER_BYTES) return null;

  const bytes = new Uint8Array(data);
  if (!GIF_ASSET_SIGNATURE.every((byte, index) => bytes[index] === byte)) return null;

  const header = new DataView(data);
  const frame = header.getUint32(GIF_ASSET_FRAME_OFFSET);
  const playback = header.getUint8(GIF_ASSET_PLAYBACK_OFFSET);
  if (playback !== GIF_ASSET_PLAYBACK.still && playback !== GIF_ASSET_PLAYBACK.animated) return null;

  const gif = data.slice(GIF_ASSET_HEADER_BYTES);
  const metadata = inspectGif(new Uint8Array(gif));
  const animated = playback === GIF_ASSET_PLAYBACK.animated;
  if (!metadata || frame >= metadata.frameCount || (animated && metadata.frameCount <= 1)) return null;

  return { mime: GIF_MIME, data: gif, metadata, frame, animated };
}
