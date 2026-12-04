/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { ICON_CROP, PNG_MIME, GIF_SIGNATURE_LENGTH, DEFAULT_SIDEBAR_ANIMATION } from "../../../config/settings/application-icon";
import type { Crop, IconCommand } from "../../../config/settings/application-icon";
import type { Message } from "../../../config/shared/messages/types";
import { ICON_EDITOR_PREVIEW_SIZE_PROPERTY } from "../../../config/ui/assets";
import { constrainCrop, INITIAL_CROP } from "../../../config/settings/icon-crop";
import { drawIconCrop } from "./crop";
import type { IconAsset, RegisteredGif } from "./preview";
import { isGif } from "../../../config/settings/gif";
import { decodeGifFrame, openGif } from "./gif";
import type { GifSource } from "./gif";

type Source = {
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

export function useIconEditor(preview: IconAsset | null, change: (command: IconCommand) => Promise<Message | null>, busy: boolean) {
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const loading = useRef(0);
  const drag = useRef<Drag | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [crop, setCrop] = useState<Crop>(INITIAL_CROP);
  const [decoding, setDecoding] = useState(false);
  const [playSidebar, setPlaySidebar] = useState<boolean>(DEFAULT_SIDEBAR_ANIMATION);
  const [error, setError] = useState<Message | null>(null);
  const disabled = busy || decoding;
  const registered = preview?.animation;
  const fileName = source?.name ?? registered?.file.name;
  const frameCount = source ? source.gif?.metadata.frameCount ?? 1 : registered?.metadata.frameCount ?? (preview ? 1 : 0);
  const frameNumber = frameCount ? (source?.frame ?? registered?.frame ?? 0) + 1 : 0;
  const canSelectFrame = Boolean(source?.gif && frameCount > 1);
  const sidebarAnimated = source ? canSelectFrame && playSidebar : registered?.playSidebar ?? false;

  useEffect(() => () => {
    loading.current += 1;
  }, []);

  const bitmap = source?.bitmap;
  const gif = source?.gif;

  useEffect(() => () => bitmap?.close(), [bitmap]);
  useEffect(() => () => gif?.decoder.close(), [gif]);
  useLayoutEffect(() => {
    if (canvas.current && !drawIconCrop(canvas.current, source?.bitmap ?? null, crop)) setError({ id: "ui.icon.decode_failed" });
  }, [source, crop]);

  useLayoutEffect(() => {
    const layout = editor.current;
    const column = controls.current;
    if (!layout || !column) return;

    const synchronize = () => {
      const size = `${column.getBoundingClientRect().height}px`;
      if (layout.style.getPropertyValue(ICON_EDITOR_PREVIEW_SIZE_PROPERTY) !== size) layout.style.setProperty(ICON_EDITOR_PREVIEW_SIZE_PROPERTY, size);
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

  async function load(file: File, registered?: RegisteredGif) {
    const sequence = ++loading.current;
    setError(null);
    setDecoding(true);
    let animation: GifSource | null = null;
    let bitmap: ImageBitmap | null = null;
    try {
      const animated = isGif(new Uint8Array(await file.slice(0, GIF_SIGNATURE_LENGTH).arrayBuffer()));
      if (!animated && file.size > ICON_CROP.maxSourceBytes) {
        if (sequence === loading.current) setError({ id: "ui.icon.source_too_large" });
        return;
      }

      const frame = registered?.frame ?? 0;
      if (animated) {
        animation = await openGif(file);
        if (animation) bitmap = await decodeGifFrame(animation, frame);
      } else bitmap = await createImageBitmap(file);
      if (sequence !== loading.current) return;

      if (!bitmap) {
        setError({ id: "ui.icon.decode_failed" });
        return;
      }
      if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > ICON_CROP.maxSourcePixels) {
        setError({ id: "ui.icon.source_too_large" });
        return;
      }

      drag.current = null;
      setSource({ bitmap, name: file.name, gif: animation, frame });
      setPlaySidebar(registered?.playSidebar ?? DEFAULT_SIDEBAR_ANIMATION);
      setCrop(registered ? constrainCrop(bitmap, registered.crop) : INITIAL_CROP);
      bitmap = null;
      animation = null;
    } catch {
      if (sequence === loading.current) setError({ id: "ui.icon.decode_failed" });
    } finally {
      bitmap?.close();
      animation?.decoder.close();
      if (sequence === loading.current) setDecoding(false);
    }
  }

  async function selectFrame(frame: number) {
    if (!source?.gif || disabled || frame === source.frame || !Number.isInteger(frame) || frame < 0 || frame >= source.gif.metadata.frameCount) return;

    const sequence = ++loading.current;
    setError(null);
    setDecoding(true);

    try {
      const next = await decodeGifFrame(source.gif, frame);
      if (sequence !== loading.current) {
        next?.close();
        return;
      }

      if (!next) {
        setError({ id: "ui.icon.decode_failed" });
        return;
      }

      drag.current = null;
      setSource({ ...source, bitmap: next, frame });
    } catch {
      if (sequence === loading.current) setError({ id: "ui.icon.decode_failed" });
    } finally {
      if (sequence === loading.current) setDecoding(false);
    }
  }

  function adjust(value: Partial<Crop>) {
    if (!source) return;
    setCrop((current) => constrainCrop(source.bitmap, { ...current, ...value }));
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
    const factor = ICON_CROP.size / Math.max(1, Math.min(bounds.width, bounds.height));
    const x = (event.clientX - previous.x) * factor;
    const y = (event.clientY - previous.y) * factor;
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    setCrop((current) => constrainCrop(source.bitmap, { ...current, offsetX: current.offsetX + x, offsetY: current.offsetY + y }));
  }

  function finish(event: PointerEvent<HTMLCanvasElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  async function apply(command: IconCommand) {
    setError(await change(command));
  }

  async function save() {
    if (!canvas.current || !source || disabled) return;

    const sequence = ++loading.current;
    setDecoding(true);

    try {
      if (!drawIconCrop(canvas.current, source.bitmap, crop)) {
        setError({ id: "ui.icon.decode_failed" });
        return;
      }

      const pngDataUrl = canvas.current.toDataURL(PNG_MIME);
      const animation = source.gif ? { data: await source.gif.file.arrayBuffer(), name: source.name, frame: source.frame, crop, playSidebar } : null;
      if (sequence !== loading.current) return;

      await apply({ action: "save", pngDataUrl, animation });
    } catch {
      if (sequence === loading.current) setError({ id: "ui.icon.decode_failed" });
    } finally {
      if (sequence === loading.current) setDecoding(false);
    }
  }

  return {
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
    error,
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
