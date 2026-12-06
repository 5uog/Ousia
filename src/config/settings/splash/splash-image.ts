/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GIF_LIMITS } from "../image/application-icon";
import type { Crop } from "../image/application-icon";
import { isCrop } from "../image/icon-crop";
import { decodeBackgroundAsset } from "../theme/theme-background";
import type { BackgroundImageSource } from "../theme/theme-background";
import { exactRecord } from "../../shared/validation";

const SIGNATURE = new TextEncoder().encode("OusiaSP1");
const HEADER_BYTES = SIGNATURE.length + Uint32Array.BYTES_PER_ELEMENT;
const JSON_ESCAPE_BYTES_PER_CHARACTER = 6;
const CROP_METADATA_MAX_BYTES = 1024;
const MAX_METADATA_BYTES = GIF_LIMITS.maxNameLength * JSON_ESCAPE_BYTES_PER_CHARACTER + CROP_METADATA_MAX_BYTES;

type SplashImageMetadata = Readonly<{
  name: string;
  crop: Crop
}>;
export type SplashImageSource = BackgroundImageSource & Readonly<{
  name: string | null;
  crop: Crop | null
}>;

function isMetadata(value: unknown): value is SplashImageMetadata {
  return exactRecord(value, ["name", "crop"]) && typeof value.name === "string" && value.name.length <= GIF_LIMITS.maxNameLength && isCrop(value.crop);
}

export function encodeSplashImage(data: ArrayBuffer, metadata: SplashImageMetadata): ArrayBuffer | null {
  if (!isMetadata(metadata) || !decodeBackgroundAsset(data)) return null;

  const header = new TextEncoder().encode(JSON.stringify(metadata));
  if (header.byteLength > MAX_METADATA_BYTES) return null;

  const bytes = new Uint8Array(HEADER_BYTES + header.byteLength + data.byteLength);
  bytes.set(SIGNATURE);
  new DataView(bytes.buffer).setUint32(SIGNATURE.length, header.byteLength);
  bytes.set(header, HEADER_BYTES);
  bytes.set(new Uint8Array(data), HEADER_BYTES + header.byteLength);
  return bytes.buffer;
}

export function decodeSplashImage(data: ArrayBuffer): SplashImageSource | null {
  const bytes = new Uint8Array(data);
  if (!SIGNATURE.every((byte, index) => bytes[index] === byte)) {
    const legacy = decodeBackgroundAsset(data);
    return legacy ? { ...legacy, name: null, crop: null } : null;
  }
  if (data.byteLength <= HEADER_BYTES) return null;

  const length = new DataView(data).getUint32(SIGNATURE.length);
  if (length > MAX_METADATA_BYTES || HEADER_BYTES + length >= data.byteLength) return null;

  try {
    const metadata: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(HEADER_BYTES, HEADER_BYTES + length)));
    if (!isMetadata(metadata)) return null;

    const source = decodeBackgroundAsset(data.slice(HEADER_BYTES + length));
    return source ? { ...source, ...metadata } : null;
  } catch {
    return null;
  }
}
