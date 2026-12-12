/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SPLASH_ASSET_SIGNATURE, SPLASH_ASSET_HEADER_BYTES } from "../../../constants/splash-image";
import { MAX_SPLASH_METADATA_BYTES } from "./image-policy";
import { GIF_LIMITS } from "../image/application-icon";
import type { Crop } from "../image/application-icon";
import { isCrop } from "../image/icon-crop";
import { decodeBackgroundAsset } from "../theme/theme-background";
import type { BackgroundImageSource } from "../theme/theme-background";
import { exactRecord } from "../../shared/validation";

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
  if (header.byteLength > MAX_SPLASH_METADATA_BYTES) return null;

  const bytes = new Uint8Array(SPLASH_ASSET_HEADER_BYTES + header.byteLength + data.byteLength);
  bytes.set(SPLASH_ASSET_SIGNATURE);
  new DataView(bytes.buffer).setUint32(SPLASH_ASSET_SIGNATURE.length, header.byteLength);
  bytes.set(header, SPLASH_ASSET_HEADER_BYTES);
  bytes.set(new Uint8Array(data), SPLASH_ASSET_HEADER_BYTES + header.byteLength);
  return bytes.buffer;
}

export function decodeSplashImage(data: ArrayBuffer): SplashImageSource | null {
  const bytes = new Uint8Array(data);
  if (!SPLASH_ASSET_SIGNATURE.every((byte, index) => bytes[index] === byte)) {
    const legacy = decodeBackgroundAsset(data);
    return legacy ? { ...legacy, name: null, crop: null } : null;
  }
  if (data.byteLength <= SPLASH_ASSET_HEADER_BYTES) return null;

  const length = new DataView(data).getUint32(SPLASH_ASSET_SIGNATURE.length);
  if (length > MAX_SPLASH_METADATA_BYTES || SPLASH_ASSET_HEADER_BYTES + length >= data.byteLength) return null;

  try {
    const metadata: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(SPLASH_ASSET_HEADER_BYTES, SPLASH_ASSET_HEADER_BYTES + length)));
    if (!isMetadata(metadata)) return null;

    const source = decodeBackgroundAsset(data.slice(SPLASH_ASSET_HEADER_BYTES + length));
    return source ? { ...source, ...metadata } : null;
  } catch {
    return null;
  }
}
