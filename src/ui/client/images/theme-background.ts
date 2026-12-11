/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { projectStyleProperty, projectAttribute } from "../layout/dom-projection";
import { decodeSplashImage } from "../../../config/settings/splash/splash-image";
import { drawIconCrop } from "../icons/crop";
import type { ImageDimensions } from "../../../config/settings/image/icon-crop";
import type { SplashImageSource } from "../../../config/settings/splash/splash-image";
import type { SplashImageField } from "../../../config/settings/splash/splash";
import { useEffect, useRef, useState } from "react";
import { GIF_MIME, PNG_MIME } from "../../../config/settings/image/application-icon";
import { BACKGROUND_MODE_LAYOUTS, BACKGROUND_MODE_PROPERTIES, BACKGROUND_MODES, BACKGROUND_PSEUDO_ELEMENT, decodeBackgroundAsset, DEFAULT_BACKGROUND_GIF_PLAYBACK, encodeBackgroundGif, THEME_BACKGROUND_ATTRIBUTE, THEME_BACKGROUND_PROPERTY } from "../../../config/settings/theme/theme-background";
import type { ThemeBackground, ThemeBackgroundEdit, BackgroundMode, BackgroundImageSource } from "../../../config/settings/theme/theme-background";
import { decodeGifFrame, openGifBuffer } from "./gif";
import { closeImageSource, loadImageSource } from "./image-source";
import type { ImageSourceFailure } from "./image-source";
import { readBinaryChunks } from "./binary-read";
import { sendBinary } from "./binary-transfer";
import { desktop, reportIconFailure } from "../state/transport";

export type BackgroundPreview = Readonly<{
  data: ArrayBuffer;
  source: BackgroundImageSource | SplashImageSource;
  url: string
}>;
export type BackgroundProjection = BackgroundPreview & Readonly<{
  id: string
}>;

export function reportBackgroundFailure(reason: ImageSourceFailure = "decode_failed", error?: unknown) {
  const id = reason === "source_too_large" ? "error.theme.background.source_too_large" : "error.theme.background.decode_failed";
  reportIconFailure(id, error);
}

export async function backgroundFrameBlob(bitmap: ImageBitmap): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;

  const context = canvas.getContext("2d");
  if (!context) return null;

  context.drawImage(bitmap, 0, 0);
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, PNG_MIME));
}

async function backgroundPreviewBlob(source: BackgroundImageSource): Promise<Blob | null> {
  if (source.mime === PNG_MIME) return new Blob([source.data], { type: PNG_MIME });
  if (source.animated) return new Blob([source.data], { type: GIF_MIME });

  const gif = await openGifBuffer(source.data.slice(0));
  if (!gif) return null;

  try {
    const bitmap = await decodeGifFrame(gif, source.frame);
    if (!bitmap) return null;

    try {
      return await backgroundFrameBlob(bitmap);
    } finally {
      bitmap.close();
    }
  } finally {
    gif.decoder.close();
  }
}

async function previewFromBlob(data: ArrayBuffer, source: BackgroundPreview["source"], blob: Blob): Promise<BackgroundPreview> {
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

export async function createBackgroundPreview(data: ArrayBuffer, field?: SplashImageField, target?: ImageDimensions): Promise<BackgroundPreview | null> {
  const dedicated = field === "splashImage";
  const splashSource = dedicated ? decodeSplashImage(data) : null;
  const source = dedicated ? splashSource : decodeBackgroundAsset(data);

  if (!source) return null;

  let blob: Blob | null;
  if (target && splashSource?.crop) {
    const decoded = await loadImageSource(new File([splashSource.data], splashSource.name ?? "", { type: splashSource.mime }), splashSource.mime === GIF_MIME ? splashSource.frame : 0, true);
    if (!decoded.ok) return null;

    try {
      const canvas = document.createElement("canvas");
      canvas.width = target.width;
      canvas.height = target.height;

      if (!drawIconCrop(canvas, decoded.value.bitmap, splashSource.crop, target)) return null;
      blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, PNG_MIME));
    } finally {
      closeImageSource(decoded.value);
    }
  } else blob = await backgroundPreviewBlob(field && source.mime === GIF_MIME ? { ...source, frame: dedicated ? source.frame : 0, animated: false } : source);

  return blob ? previewFromBlob(data, source, blob) : null;
}

export type BackgroundFileResult = Readonly<{
  ok: true;
  value: BackgroundPreview
}> | Readonly<{
  ok: false;
  reason: ImageSourceFailure
}>;

export async function prepareBackgroundFile(file: File, playback = DEFAULT_BACKGROUND_GIF_PLAYBACK): Promise<BackgroundFileResult> {
  const decoded = await loadImageSource(file);
  if (decoded.ok === false) return decoded;

  try {
    const { bitmap, gif } = decoded.value;
    const animated = gif !== null && playback && gif.metadata.frameCount > 1;

    const blob = animated ? new Blob([file], { type: GIF_MIME }) : await backgroundFrameBlob(bitmap);
    if (!blob) return { ok: false, reason: "decode_failed" };

    const data = gif ? encodeBackgroundGif(await gif.file.arrayBuffer(), 0, animated) : await blob.arrayBuffer();
    if (!data) return { ok: false, reason: "decode_failed" };

    const source = decodeBackgroundAsset(data);
    if (!source) return { ok: false, reason: "decode_failed" };

    return { ok: true, value: await previewFromBlob(data, source, blob) };
  } finally {
    closeImageSource(decoded.value);
  }
}

export function sendThemeBackground(expectedRevision: number, edit: ThemeBackgroundEdit) {
  const { data, ...settings } = edit;
  if (!(data instanceof ArrayBuffer)) return desktop.saveThemeBackground({ expectedRevision, data, ...settings });

  return sendBinary(data, "themeBackground", expectedRevision, desktop.uploadThemeBackground, (reference) => desktop.saveThemeBackground({ expectedRevision, data: reference, ...settings }));
}

type BackgroundInput = {
  id: string;
  field: SplashImageField | undefined;
  bytes: Promise<ArrayBuffer | null>;
  cancel: () => void
};

type ProjectedBackground = Readonly<{
  input: BackgroundInput;
  width: number | undefined;
  height: number | undefined;
  asset: BackgroundProjection
}>;

export function useThemeBackground(id: ThemeBackground, field?: SplashImageField, target?: ImageDimensions): BackgroundProjection | null {
  const input = useRef<BackgroundInput | null>(null);
  const [projection, setProjection] = useState<ProjectedBackground | null>(null);
  const width = target?.width;
  const height = target?.height;

  useEffect(() => () => {
    input.current?.cancel();
    input.current = null;
  }, [id, field]);

  useEffect(() => {
    setProjection(null);
    if (id === null) return;

    function acquire(id: string): BackgroundInput {
      let active = true;
      const bytes = (field ? desktop.readSplashImage(field) : desktop.readThemeBackground()).then(async (result) => {
        if (!active || !result.ok || result.value?.id !== id) return null;

        return readBinaryChunks(result.value.byteLength, async (offset) => {
          const chunk = await (field ? desktop.readSplashImageChunk({ field, id, offset }) : desktop.readThemeBackgroundChunk({ id, offset }));
          return chunk.ok ? chunk.value : null;
        }, () => active);
      });

      const acquired = {
        id,
        field,
        bytes,
        cancel: () => {
          active = false;
        }
      };

      const forget = () => {
        if (input.current === acquired) input.current = null;
      };

      void bytes.then((value) => {
        if (!value) forget();
      }, forget);
      return acquired;
    }

    const current = input.current ?? acquire(id);
    input.current = current;

    let active = true;
    let preview: BackgroundPreview | null = null;
    const reportFailure = (error?: unknown) => {
      if (field) reportIconFailure(field === "splashImage" ? "error.splash.image.invalid" : "error.splash.background.invalid", error);
      else reportBackgroundFailure(undefined, error);
    };

    void current.bytes.then(async (bytes) => {
      if (!bytes || !active) return;

      const dimensions = width !== undefined && height !== undefined ? { width, height } : undefined;
      preview = await createBackgroundPreview(bytes, field, dimensions);
      if (!active) {
        if (preview) URL.revokeObjectURL(preview.url);
        return;
      }

      if (preview) setProjection({
        input: current,
        width,
        height,
        asset: { ...preview, id: current.id }
      });
      else reportFailure();
    }).catch((error) => {
      if (active) reportFailure(error);
    });

    return () => {
      active = false;
      if (preview) URL.revokeObjectURL(preview.url);
    };
  }, [id, field, width, height]);

  return projection && projection.input.id === id && projection.input.field === field && projection.width === width && projection.height === height ? projection.asset : null;
}

export function projectBackground(root: HTMLElement, asset: BackgroundProjection | null, mode: BackgroundMode) {
  if (asset === null) projectStyleProperty(root.style, THEME_BACKGROUND_PROPERTY, null);
  else projectStyleProperty(root.style, THEME_BACKGROUND_PROPERTY, `url("${asset.url}")`);

  projectAttribute(root, THEME_BACKGROUND_ATTRIBUTE, asset === null ? null : "true");

  const layout = BACKGROUND_MODE_LAYOUTS[mode];
  projectStyleProperty(root.style, BACKGROUND_MODE_PROPERTIES.size, layout.size);
  projectStyleProperty(root.style, BACKGROUND_MODE_PROPERTIES.repeat, layout.repeat);
}

export function observeBackground(root: HTMLElement, asset: BackgroundProjection | null) {
  const projected = getComputedStyle(root.ownerDocument.body, BACKGROUND_PSEUDO_ELEMENT);
  const backgroundMode = BACKGROUND_MODES.find((candidate) => {
    const { size, repeat } = BACKGROUND_MODE_LAYOUTS[candidate];
    return projected.backgroundSize === size && projected.backgroundRepeat === repeat;
  }) ?? null;

  return { backgroundImage: asset && projected.backgroundImage.includes(asset.url) ? asset.id : null, backgroundMode };
}
