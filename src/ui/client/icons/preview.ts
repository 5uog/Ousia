/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useState } from "react";
import { DEFAULT_ICON, GIF_MIME, GIF_TRANSFER_CHUNK_BYTES, PNG_DATA_URL_PREFIX, PNG_MIME } from "../../../config/settings/application-icon";
import type { Crop, GifMetadata, IconCommand } from "../../../config/settings/application-icon";
import { desktop, reportClientFailure } from "../transport";

export type RegisteredGif = Readonly<{
  file: File;
  url: string;
  metadata: GifMetadata;
  frame: number;
  crop: Readonly<Crop>;
  playSidebar: boolean
}>;

export type IconAsset = Readonly<{
  revision: number;
  url: string;
  animation: RegisteredGif | null
}>;

export async function sendApplicationIcon(command: IconCommand) {
  if (command.action === "select") return desktop.setApplicationIcon(command);
  if (!command.animation) return desktop.setApplicationIcon({ action: "save", pngDataUrl: command.pngDataUrl, animation: null });

  const { data, ...descriptor } = command.animation;
  try {
    const begin = await desktop.iconUpload({ action: "begin", byteLength: data.byteLength });
    if (!begin.ok) return begin;

    for (let offset = 0; offset < data.byteLength; offset += GIF_TRANSFER_CHUNK_BYTES) {
      const chunk = await desktop.iconUpload({ action: "append", offset, data: data.slice(offset, offset + GIF_TRANSFER_CHUNK_BYTES) });
      if (!chunk.ok) return chunk;
    }

    return await desktop.setApplicationIcon({
      action: "save",
      pngDataUrl: command.pngDataUrl,
      animation: { ...descriptor, byteLength: data.byteLength }
    });
  } finally {
    await desktop.iconUpload({ action: "cancel" }).catch(reportClientFailure);
  }
}

export function useApplicationIconPreview(revision: number): IconAsset | null {
  const [preview, setPreview] = useState<IconAsset | null>(null);

  useEffect(() => {
    if (revision === DEFAULT_ICON.customRevision) return;

    let active = true;
    const urls: string[] = [];

    function objectUrl(blob: Blob): string {
      const url = URL.createObjectURL(blob);
      urls.push(url);
      return url;
    }

    void desktop.iconPreview().then(async (result) => {
      if (!active) return;
      if (!result.ok) return;
      if (!result.value || result.value.revision !== revision || !result.value.pngDataUrl.startsWith(PNG_DATA_URL_PREFIX)) {
        reportClientFailure();
        return;
      }

      const { pngDataUrl, animation } = result.value;
      const data = atob(pngDataUrl.slice(PNG_DATA_URL_PREFIX.length));
      const bytes = new Uint8Array(data.length);
      for (let index = 0; index < data.length; index++) bytes[index] = data.charCodeAt(index);

      let gif: RegisteredGif | null = null;
      if (animation) {
        const { byteLength, name, metadata, frame, crop, playSidebar } = animation;
        if (!Number.isSafeInteger(byteLength) || byteLength <= 0) {
          reportClientFailure();
          return;
        }

        const chunks: ArrayBuffer[] = [];

        for (let offset = 0; offset < byteLength; offset += GIF_TRANSFER_CHUNK_BYTES) {
          const chunk = await desktop.iconRead({ revision, offset });
          if (!active) return;
          if (!chunk.ok) return;
          if (!(chunk.value instanceof ArrayBuffer) || chunk.value.byteLength !== Math.min(GIF_TRANSFER_CHUNK_BYTES, byteLength - offset)) {
            reportClientFailure();
            return;
          }

          chunks.push(chunk.value);
        }

        const file = new File(chunks, name, { type: GIF_MIME });
        gif = { file, url: objectUrl(file), metadata, frame, crop, playSidebar };
      }

      const url = objectUrl(new Blob([bytes], { type: PNG_MIME }));
      setPreview({ revision, url, animation: gif });
    }).catch(() => {
      if (active) reportClientFailure();
    });

    return () => {
      active = false;
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [revision]);

  return preview?.revision === revision ? preview : null;
}
