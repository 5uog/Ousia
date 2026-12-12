/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ICON_CROP } from "../../../config/settings/image/application-icon";
import { GIF_SIGNATURE_LENGTH } from "../../../constants/gif";
import { isGif } from "../../../config/settings/image/helpers/gif";
import { decodeGifFrame, openGif } from "./gif";
import type { GifSource } from "./gif";

export type ImageSource = Readonly<{
  bitmap: ImageBitmap;
  gif: GifSource | null
}>;
export type ImageSourceFailure = "decode_failed" | "source_too_large";
export type ImageSourceResult = Readonly<{
  ok: true;
  value: ImageSource
}> | Readonly<{
  ok: false;
  reason: ImageSourceFailure;
  error?: unknown
}>;

export function closeImageSource(source: ImageSource) {
  source.bitmap.close();
  source.gif?.decoder.close();
}

export async function loadImageSource(file: File, frame = 0, stored = false): Promise<ImageSourceResult> {
  let bitmap: ImageBitmap | null = null;
  let gif: GifSource | null = null;

  try {
    const animated = isGif(new Uint8Array(await file.slice(0, GIF_SIGNATURE_LENGTH).arrayBuffer()));
    if (!stored && !animated && file.size > ICON_CROP.maxSourceBytes) return { ok: false, reason: "source_too_large" };

    if (animated) {
      gif = await openGif(file);
      if (gif) bitmap = await decodeGifFrame(gif, frame);
    } else bitmap = await createImageBitmap(file);

    if (!bitmap) return { ok: false, reason: "decode_failed" };
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > ICON_CROP.maxSourcePixels) return { ok: false, reason: "source_too_large" };

    const value = { bitmap, gif };

    bitmap = null;
    gif = null;
    return { ok: true, value };
  } catch (error) {
    return { ok: false, reason: "decode_failed", error };
  } finally {
    bitmap?.close();
    gif?.decoder.close();
  }
}
