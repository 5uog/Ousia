/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import png from "../../app/data/png.json";
import type { BinaryReference } from "./binary-transfer";

export const ICON_CHOICES = ["default", "custom"] as const;
export type IconChoice = (typeof ICON_CHOICES)[number];
export type Crop = {
  zoom: number;
  rotation: number;
  offsetX: number;
  offsetY: number
};

export type GifMetadata = Readonly<{
  width: number;
  height: number;
  frameCount: number
}>;

export type IconAnimationInput = Readonly<{
  data: ArrayBuffer;
  name: string;
  frame: number;
  crop: Readonly<Crop>;
  playSidebar: boolean
}>;
export type IconAnimation = IconAnimationInput & {
  metadata: GifMetadata
};

export type IconPreview = Readonly<{
  revision: number;
  pngDataUrl: string;
  animation: IconAnimation | null
}>;

export type ApplicationIconState = Readonly<{
  selection: IconChoice;
  customRevision: number
}>;

export type IconSnapshot = Readonly<{
  state: ApplicationIconState;
  preview: IconPreview | null
}>;

export type IconCommand = {
  action: "select";
  selection: IconChoice
} | {
  action: "save";
  pngDataUrl: string;
  animation: IconAnimationInput | null
};

export type IconAnimationSettings = Omit<IconAnimationInput, "data">;
export type IconAnimationDescriptor = IconAnimationSettings & Readonly<{
  byteLength: number
}>;

export type IconPreviewDescriptor = Omit<IconPreview, "animation"> & Readonly<{
  animation: (IconAnimationDescriptor & {
    metadata: GifMetadata
  }) | null
}>;

export type IconWireCommand = Extract<IconCommand, {
  action: "select"
}> | {
  action: "save";
  pngDataUrl: string;
  animation: (IconAnimationDescriptor & BinaryReference) | null
};

export type IconRead = Readonly<{
  revision: number;
  offset: number
}>;

export const DEFAULT_ICON: ApplicationIconState = Object.freeze({ selection: "default", customRevision: 0 });
export const ICON_CROP = Object.freeze({ size: 256, zoomMin: 1, zoomMax: 4, zoomStep: 0.01, rotationMin: -180, rotationMax: 180, rotationStep: 1, maxSourceBytes: 20 * 1024 * 1024, maxSourcePixels: 64 * 1024 * 1024 });
export const MAX_CUSTOM_ICON_BYTES = 1024 * 1024;
export const PNG_MIME = "image/png";
export const PNG_DATA_URL_PREFIX = `data:${PNG_MIME};base64,`;
export const MAX_PNG_DATA_URL_LENGTH = PNG_DATA_URL_PREFIX.length + Math.ceil(MAX_CUSTOM_ICON_BYTES / 3) * 4;
export const PNG_SIGNATURE = Object.freeze(png.signature);
const pngChunkHeaderBytes = png.chunk.lengthBytes + png.chunk.typeBytes;
const pngChunkOverhead = pngChunkHeaderBytes + png.chunk.crcBytes;
export const PNG_STRUCTURE = Object.freeze({ ...png, chunkHeaderBytes: pngChunkHeaderBytes, chunkOverhead: pngChunkOverhead, minimumBytes: PNG_SIGNATURE.length + png.header.bytes + 2 * pngChunkOverhead });

export const GIF_MIME = "image/gif";
export const GIF_FRAME_INPUT = Object.freeze({ minimum: 1, step: 1 });

export function gifFrameInputMaximum(frameCount: number): number {
  return Math.max(GIF_FRAME_INPUT.minimum, frameCount);
}

export const GIF_LIMITS = Object.freeze({ maxNameLength: 1024 });

export const GIF_SIGNATURES = Object.freeze(["GIF87a", "GIF89a"] as const);
export const GIF_SIGNATURE_LENGTH = GIF_SIGNATURES[0].length;
export const GIF_STRUCTURE = Object.freeze({
  screen: { bytes: 13, minimumFileBytes: 14, widthOffset: 6, heightOffset: 8, packedOffset: 10 },
  image: { bytes: 9, leftOffset: 0, topOffset: 2, widthOffset: 4, heightOffset: 6, packedOffset: 8 },
  colorTable: { presentMask: 0x80, sizeMask: 7, bytesPerColor: 3 },
  marker: { trailer: 0x3b, extension: 0x21, image: 0x2c },
  lzw: { minimumCodeSize: 2, maximumCodeSize: 8 }
});
export const DEFAULT_SIDEBAR_ANIMATION = true;
