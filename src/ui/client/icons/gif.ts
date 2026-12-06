/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GIF_MIME } from "../../../config/settings/image/application-icon";
import { inspectGif } from "../../../config/settings/image/gif";
import type { GifMetadata } from "../../../config/settings/image/application-icon";

export type GifSource = Readonly<{
  file: File;
  metadata: GifMetadata;
  decoder: ImageDecoder
}>;

export async function openGif(file: File): Promise<GifSource | null> {
  const data = new Uint8Array(await file.arrayBuffer());
  const metadata = inspectGif(data);
  if (!metadata || typeof ImageDecoder === "undefined" || !await ImageDecoder.isTypeSupported(GIF_MIME)) return null;

  const decoder = new ImageDecoder({ data, type: GIF_MIME, preferAnimation: true });
  try {
    await decoder.tracks.ready;
    await decoder.completed;
    if (decoder.tracks.selectedTrack?.frameCount !== metadata.frameCount) {
      decoder.close();
      return null;
    }
    return { file, metadata, decoder };
  } catch {
    decoder.close();
    return null;
  }
}

export async function decodeTimedGifFrame(source: GifSource, frameIndex: number): Promise<{
  bitmap: ImageBitmap;
  duration: number | null
} | null> {
  if (!Number.isInteger(frameIndex) || frameIndex < 0 || frameIndex >= source.metadata.frameCount) return null;

  const { image, complete } = await source.decoder.decode({ frameIndex, completeFramesOnly: true });
  try {
    if (!complete || image.displayWidth !== source.metadata.width || image.displayHeight !== source.metadata.height) return null;
    return { bitmap: await createImageBitmap(image), duration: image.duration };
  } finally {
    image.close();
  }
}

export async function decodeGifFrame(source: GifSource, frameIndex: number): Promise<ImageBitmap | null> {
  const frame = await decodeTimedGifFrame(source, frameIndex);
  return frame?.bitmap ?? null;
}
