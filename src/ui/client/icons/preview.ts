/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useState } from "react";
import { DEFAULT_ICON } from "../../../config/settings/image/application-icon";
import { GIF_MIME } from "../../../constants/gif";
import { PNG_DATA_URL_PREFIX, PNG_MIME } from "../../../constants/png";
import type { Crop, GifMetadata, IconCommand } from "../../../config/settings/image/application-icon";
import { readBinaryChunks } from "../images/binary-read";
import { sendBinary } from "../images/binary-transfer";
import { desktop, reportClientFailure } from "../state/transport";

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

export async function sendApplicationIcon(command: IconCommand, revision: number) {
  if (command.action === "select") return desktop.setApplicationIcon(command);
  if (!command.animation) return desktop.setApplicationIcon({ action: "save", pngDataUrl: command.pngDataUrl, animation: null });

  const { data, ...descriptor } = command.animation;
  return sendBinary(data, "icon", revision, desktop.iconUpload, (reference) => desktop.setApplicationIcon({
    action: "save",
    pngDataUrl: command.pngDataUrl,
    animation: { ...descriptor, ...reference }
  }));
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
        const buffer = await readBinaryChunks(byteLength, async (offset) => {
          const result = await desktop.iconRead({ revision, offset });
          return result.ok ? result.value : null;
        }, () => active);
        if (!buffer) return;

        const file = new File([buffer], name, { type: GIF_MIME });
        gif = { file, url: objectUrl(file), metadata, frame, crop, playSidebar };
      }

      const url = objectUrl(new Blob([bytes], { type: PNG_MIME }));
      setPreview({ revision, url, animation: gif });
    }).catch((error) => {
      if (active) reportClientFailure(error);
    });

    return () => {
      active = false;
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [revision]);

  return preview?.revision === revision ? preview : null;
}
