/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { DEFAULT_SIDEBAR_ANIMATION } from "../../../config/settings/image/application-icon";
import { PNG_MIME } from "../../../constants/png";
import type { Crop, IconCommand } from "../../../config/settings/image/application-icon";
import { reportIconFailure } from "../state/transport";
import { ICON_EDITOR_PREVIEW_SIZE_PROPERTY } from "../../../config/ui/assets";
import { projectPixelLength } from "../layout/dom-projection";
import { constrainCrop, INITIAL_CROP, ICON_CROP_TARGET } from "../../../config/settings/image/icon-crop";
import { drawIconCrop } from "./crop";
import type { IconAsset, RegisteredGif } from "./preview";
import { closeImageSource, loadImageSource } from "../images/image-source";
import { decodeGifFrame } from "../images/gif";
import type { GifSource } from "../images/gif";

export type EditorSource = {
  file: File;
  bitmap: ImageBitmap;
  name: string;
  gif: GifSource | null;
  frame: number
};

type Drag = {
  pointerId: number;
  x: number;
  y: number
};

type EditorOptions = Readonly<{
  target?: typeof ICON_CROP_TARGET;
  saveImage?: (source: EditorSource, crop: Crop, isCurrent: () => boolean) => Promise<boolean>;
  reportFailure?: typeof reportIconFailure
}>;

export function useIconEditor(preview: IconAsset | null, change: ((command: IconCommand) => Promise<void>) | null, busy: boolean, options: EditorOptions = {}) {
  const target = options.target ?? ICON_CROP_TARGET;
  const reportFailure = options.reportFailure ?? reportIconFailure;
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const loading = useRef(0);
  const drag = useRef<Drag | null>(null);
  const [source, setSource] = useState<EditorSource | null>(null);
  const pendingSource = useRef<EditorSource | null>(null);
  const bitmaps = useRef(new Set<ImageBitmap>());
  const decoders = useRef(new Set<ImageDecoder>());
  const [crop, setCrop] = useState<Crop>(INITIAL_CROP);
  const [decoding, setDecoding] = useState(false);
  const [playSidebar, setPlaySidebar] = useState<boolean>(DEFAULT_SIDEBAR_ANIMATION);
  const disabled = busy || decoding;
  const registered = preview?.animation;
  const fileName = source?.name ?? registered?.file.name;
  const frameCount = source ? source.gif?.metadata.frameCount ?? 1 : registered?.metadata.frameCount ?? (preview ? 1 : 0);
  const frameNumber = frameCount ? (source?.frame ?? registered?.frame ?? 0) + 1 : 0;
  const canSelectFrame = Boolean(source?.gif && frameCount > 1);
  const sidebarAnimated = source ? canSelectFrame && playSidebar : registered?.playSidebar ?? false;

  useLayoutEffect(() => () => {
    loading.current += 1;

    for (const bitmap of bitmaps.current) bitmap.close();
    for (const decoder of decoders.current) decoder.close();

    bitmaps.current.clear();
    decoders.current.clear();
    pendingSource.current = null;
  }, []);

  function replaceSource(next: EditorSource | null) {
    if (next) bitmaps.current.add(next.bitmap);
    if (next?.gif) decoders.current.add(next.gif.decoder);

    pendingSource.current = next;
    setSource(next);
  }

  useLayoutEffect(() => {
    if (source !== pendingSource.current) return;

    for (const bitmap of bitmaps.current) {
      if (bitmap === source?.bitmap) continue;
      bitmap.close();
      bitmaps.current.delete(bitmap);
    }
    for (const decoder of decoders.current) {
      if (decoder === source?.gif?.decoder) continue;
      decoder.close();
      decoders.current.delete(decoder);
    }
  }, [source]);
  useLayoutEffect(() => {
    if (canvas.current && !drawIconCrop(canvas.current, source?.bitmap ?? null, crop, target)) reportFailure("error.app.icon.decode_failed");
  }, [source, crop, target.width, target.height, reportFailure]);

  useLayoutEffect(() => {
    const layout = editor.current;
    const column = controls.current;
    if (!layout || !column) return;

    const synchronize = () => {
      projectPixelLength(layout.style, ICON_EDITOR_PREVIEW_SIZE_PROPERTY, column.getBoundingClientRect().height);
    };
    synchronize();

    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(synchronize);
    });

    observer.observe(layout, { box: "border-box" });
    observer.observe(column, { box: "border-box" });

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  async function load(file: File, registered?: Pick<RegisteredGif, "frame" | "crop" | "playSidebar">) {
    const sequence = ++loading.current;
    setDecoding(true);
    const frame = registered?.frame ?? 0;

    try {
      const result = await loadImageSource(file, frame, registered !== undefined);
      if (sequence !== loading.current) {
        if (result.ok) closeImageSource(result.value);
        return;
      }

      if (!result.ok) {
        reportFailure(result.reason === "source_too_large" ? "error.app.icon.source_too_large" : "error.app.icon.decode_failed", result.error);
        return;
      }

      const { bitmap, gif } = result.value;

      drag.current = null;
      replaceSource({ file, bitmap, name: file.name, gif, frame });
      setPlaySidebar(registered?.playSidebar ?? DEFAULT_SIDEBAR_ANIMATION);
      setCrop(registered ? constrainCrop(bitmap, registered.crop, target) : INITIAL_CROP);
    } finally {
      if (sequence === loading.current) setDecoding(false);
    }
  }

  async function selectFrame(frame: number) {
    if (!source?.gif || disabled || frame === source.frame || !Number.isInteger(frame) || frame < 0 || frame >= source.gif.metadata.frameCount) return;

    const sequence = ++loading.current;
    setDecoding(true);

    try {
      const next = await decodeGifFrame(source.gif, frame);
      if (sequence !== loading.current) {
        next?.close();
        return;
      }

      if (!next) {
        reportFailure("error.app.icon.decode_failed");
        return;
      }

      drag.current = null;
      replaceSource({ ...source, bitmap: next, frame });
    } catch (error) {
      if (sequence === loading.current) reportFailure("error.app.icon.decode_failed", error);
    } finally {
      if (sequence === loading.current) setDecoding(false);
    }
  }

  function adjust(value: Partial<Crop>) {
    if (!source) return;
    setCrop((current) => constrainCrop(source.bitmap, { ...current, ...value }, target));
  }

  function beginDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (!source || disabled || drag.current) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const previous = drag.current;
    if (disabled || !source || !previous || previous.pointerId !== event.pointerId) return;

    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - previous.x) * target.width / Math.max(1, bounds.width);
    const y = (event.clientY - previous.y) * target.height / Math.max(1, bounds.height);

    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    setCrop((current) => constrainCrop(source.bitmap, { ...current, offsetX: current.offsetX + x, offsetY: current.offsetY + y }, target));
  }

  function finish(event: PointerEvent<HTMLCanvasElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  async function apply(command: IconCommand) {
    await change?.(command);
  }

  async function save() {
    if (!canvas.current || !source || disabled) return;

    const sequence = ++loading.current;
    setDecoding(true);

    try {
      if (options.saveImage) {
        if (await options.saveImage(source, constrainCrop(source.bitmap, crop, target), () => sequence === loading.current) && sequence === loading.current) replaceSource(null);
        return;
      }

      if (!drawIconCrop(canvas.current, source.bitmap, crop, target)) {
        reportFailure("error.app.icon.decode_failed");
        return;
      }

      const pngDataUrl = canvas.current.toDataURL(PNG_MIME);
      const animation = source.gif ? { data: await source.gif.file.arrayBuffer(), name: source.name, frame: source.frame, crop, playSidebar } : null;
      if (sequence !== loading.current) return;

      await apply({ action: "save", pngDataUrl, animation });
    } catch (error) {
      if (sequence === loading.current) reportFailure("error.app.icon.decode_failed", error);
    } finally {
      if (sequence === loading.current) setDecoding(false);
    }
  }

  function reset() {
    loading.current += 1;
    drag.current = null;

    replaceSource(null);
    setDecoding(false);
  }

  return {
    reset,
    input,
    canvas,
    editor,
    controls,
    source,
    crop,
    disabled,
    registered,
    fileName,
    frameCount,
    frameNumber,
    canSelectFrame,
    sidebarAnimated,
    load,
    selectFrame,
    adjust,
    beginDrag,
    move,
    finish,
    apply,
    save,
    toggleSidebar: () => setPlaySidebar((current) => !current)
  };
}
