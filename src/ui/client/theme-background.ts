/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useState } from "react";
import { GIF_MIME, PNG_MIME } from "../../config/settings/application-icon";
import { BACKGROUND_MODE_LAYOUTS, BACKGROUND_MODE_PROPERTIES, BACKGROUND_MODES, BACKGROUND_PSEUDO_ELEMENT, decodeBackgroundAsset, THEME_BACKGROUND_PROPERTY, THEME_IMAGE_LIMITS, themeImageDimensions } from "../../config/settings/theme-background";
import type { ThemeBackground, BackgroundMode, BackgroundImageSource } from "../../config/settings/theme-background";
import { decodeGifFrame, openGif } from "./icons/gif";
import { desktop } from "./transport";

export type BackgroundPreview = Readonly<{
  data: ArrayBuffer;
  source: BackgroundImageSource;
  url: string
}>;
export type BackgroundProjection = BackgroundPreview & Readonly<{
  id: string
}>;

export function reportBackgroundFailure() {
  void desktop.reportClientFailure("error.theme.background.invalid").catch(() => {});
}

async function backgroundFrameBlob(bitmap: ImageBitmap): Promise<Blob | null> {
  if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > THEME_IMAGE_LIMITS.pixels) return null;

  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) return null;

  context.drawImage(bitmap, 0, 0);
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, PNG_MIME));
}

export async function backgroundFramePng(bitmap: ImageBitmap): Promise<ArrayBuffer | null> {
  const blob = await backgroundFrameBlob(bitmap);
  const data = await blob?.arrayBuffer();
  return data && themeImageDimensions(data) ? data : null;
}

async function backgroundPreviewBlob(source: BackgroundImageSource): Promise<Blob | null> {
  if (source.mime === PNG_MIME) return new Blob([source.data], { type: PNG_MIME });

  const gif = await openGif(new File([source.data], "", { type: GIF_MIME }));
  if (!gif) return null;

  try {
    const bitmap = await decodeGifFrame(gif, source.frame);
    if (!bitmap) return null;

    try {
      if (source.animated) return new Blob([source.data], { type: GIF_MIME });

      return await backgroundFrameBlob(bitmap);
    } finally {
      bitmap.close();
    }
  } finally {
    gif.decoder.close();
  }
}

export async function createBackgroundPreview(data: ArrayBuffer): Promise<BackgroundPreview | null> {
  const source = decodeBackgroundAsset(data);
  if (!source) return null;

  const blob = await backgroundPreviewBlob(source);
  if (!blob) return null;

  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { data, source, url };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export function useThemeBackground(id: ThemeBackground): BackgroundProjection | null {
  const [asset, setAsset] = useState<BackgroundProjection | null>(null);

  useEffect(() => {
    setAsset(null);
    if (id === null) return;

    let active = true;
    let preview: BackgroundPreview | null = null;

    void desktop.readThemeBackground().then(async (result) => {
      if (!active || !result.ok || result.value?.id !== id) return;

      preview = await createBackgroundPreview(result.value.data);
      if (!active) {
        if (preview) URL.revokeObjectURL(preview.url);
        return;
      }

      if (preview) setAsset({ ...preview, id });
      else reportBackgroundFailure();
    }).catch(() => {
      if (active) reportBackgroundFailure();
    });

    return () => {
      active = false;
      if (preview) URL.revokeObjectURL(preview.url);
    };
  }, [id]);

  return asset?.id === id ? asset : null;
}

export function projectBackground(root: HTMLElement, asset: BackgroundProjection | null, mode: BackgroundMode) {
  if (asset === null) root.style.removeProperty(THEME_BACKGROUND_PROPERTY);
  else root.style.setProperty(THEME_BACKGROUND_PROPERTY, `url("${asset.url}")`);

  const layout = BACKGROUND_MODE_LAYOUTS[mode];
  root.style.setProperty(BACKGROUND_MODE_PROPERTIES.size, layout.size);
  root.style.setProperty(BACKGROUND_MODE_PROPERTIES.repeat, layout.repeat);

  const projected = getComputedStyle(root.ownerDocument.body, BACKGROUND_PSEUDO_ELEMENT);
  const backgroundMode = BACKGROUND_MODES.find((candidate) => {
    const { size, repeat } = BACKGROUND_MODE_LAYOUTS[candidate];
    return projected.backgroundSize === size && projected.backgroundRepeat === repeat;
  }) ?? null;

  return { backgroundImage: asset && projected.backgroundImage.includes(asset.url) ? asset.id : null, backgroundMode };
}
