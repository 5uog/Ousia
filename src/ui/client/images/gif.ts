/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GIF_MIME } from "../../../config/settings/image/application-icon";
import { inspectGif } from "../../../config/settings/image/gif";
import type { GifMetadata } from "../../../config/settings/image/application-icon";

export type GifDecoder = Readonly<{
  metadata: GifMetadata;
  decoder: ImageDecoder
}>;

export type GifSource = GifDecoder & Readonly<{
  file: File
}>;

export async function openGifBuffer(data: ArrayBuffer): Promise<GifDecoder | null> {
  const metadata = inspectGif(new Uint8Array(data));
  if (!metadata || typeof ImageDecoder === "undefined" || !await ImageDecoder.isTypeSupported(GIF_MIME)) return null;

  let decoder: ImageDecoder | undefined;
  try {
    decoder = new ImageDecoder({
      data,
      transfer: [data],
      type: GIF_MIME,
      preferAnimation: true
    });

    await decoder.tracks.ready;
    await decoder.completed;

    if (decoder.tracks.selectedTrack?.frameCount !== metadata.frameCount) {
      decoder.close();
      return null;
    }
    return { metadata, decoder };
  } catch (error) {
    decoder?.close();
    throw error;
  }
}

export async function openGif(file: File): Promise<GifSource | null> {
  const source = await openGifBuffer(await file.arrayBuffer());
  return source ? { ...source, file } : null;
}

export async function decodeTimedGifFrame(source: GifDecoder, frameIndex: number): Promise<{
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

export async function decodeGifFrame(source: GifDecoder, frameIndex: number): Promise<ImageBitmap | null> {
  const frame = await decodeTimedGifFrame(source, frameIndex);
  return frame?.bitmap ?? null;
}
