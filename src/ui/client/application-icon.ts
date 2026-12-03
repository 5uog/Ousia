/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useState } from "react";
import { GIF_MIME, PNG_DATA_URL_PREFIX } from "../../config/settings/application-icons";
import type { Crop, GifMetadata } from "../../config/settings/application-icons";
import { desktop, reportClientFailure } from "./transport";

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

export function useApplicationIconPreview(revision: number): IconAsset | null {
  const [preview, setPreview] = useState<IconAsset | null>(null);
  useEffect(() => {
    if (revision === 0) return;
    let active = true;
    const urls: string[] = [];
    function objectUrl(blob: Blob): string {
      const url = URL.createObjectURL(blob);
      urls.push(url);
      return url;
    }
    void desktop.iconPreview().then((result) => {
      if (!active) return;
      if (!result.ok || !result.value || result.value.revision !== revision || !result.value.pngDataUrl.startsWith(PNG_DATA_URL_PREFIX)) {
        reportClientFailure();
        return;
      }
      const { pngDataUrl, animation } = result.value;
      const data = atob(pngDataUrl.slice(PNG_DATA_URL_PREFIX.length));
      const bytes = new Uint8Array(data.length);
      for (let index = 0; index < data.length; index++) bytes[index] = data.charCodeAt(index);
      const url = objectUrl(new Blob([bytes], { type: "image/png" }));
      let gif: RegisteredGif | null = null;
      if (animation) {
        const { data, name, metadata, frame, crop, playSidebar } = animation;
        const file = new File([data], name, { type: GIF_MIME });
        gif = { file, url: objectUrl(file), metadata, frame, crop, playSidebar };
      }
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
