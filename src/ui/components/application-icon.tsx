/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { GIF_LIMITS, ICON_CHOICES, ICON_CROP } from "../../config/settings/application-icons";
import type { ApplicationIconState, IconCommand } from "../../config/settings/application-icons";
import { LOGO_URL } from "../../config/ui/assets";
import { UI_TARGETS } from "../../config/ui/navigation";
import type { Message } from "../../config/shared/messages/types";
import { constrainCrop, drawIconCrop, INITIAL_CROP } from "../client/icon-crop";
import type { Crop } from "../client/icon-crop";
import { isGif } from "../../config/settings/gif";
import { decodeGifFrame, openGif } from "../client/gif-icon";
import type { GifSource } from "../client/gif-icon";

type Props = {
  icon: ApplicationIconState;
  preview: string | null;
  text: (message: Message) => string;
  change: (command: IconCommand) => Promise<Message | null>;
  busy: boolean
};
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

export function ApplicationIcon({ icon, preview, text, change, busy }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const loading = useRef(0);
  const drag = useRef<Drag | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [crop, setCrop] = useState<Crop>(INITIAL_CROP);
  const [decoding, setDecoding] = useState(false);
  const [error, setError] = useState<Message | null>(null);
  const disabled = busy || decoding;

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

  async function load(file: File) {
    const sequence = ++loading.current;
    setError(null);
    setDecoding(true);
    let animation: GifSource | null = null;
    let bitmap: ImageBitmap | null = null;
    try {
      const animated = isGif(new Uint8Array(await file.slice(0, 6).arrayBuffer()));
      if (file.size > (animated ? GIF_LIMITS.maxSourceBytes : ICON_CROP.maxSourceBytes)) {
        if (sequence === loading.current) setError(animated ? {
          id: "ui.icon.gif_too_large",
          params: { limit: GIF_LIMITS.maxSourceBytes / (1024 * 1024) }
        } : { id: "ui.icon.source_too_large" });
        return;
      }
      if (animated) {
        animation = await openGif(file);
        if (animation) bitmap = await decodeGifFrame(animation, 0);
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
      setSource({ bitmap, name: file.name, gif: animation, frame: 0 });
      bitmap = null;
      animation = null;
      setCrop(INITIAL_CROP);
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
    try {
      if (!drawIconCrop(canvas.current, source.bitmap, crop)) {
        setError({ id: "ui.icon.decode_failed" });
        return;
      }
      await apply({ action: "save", pngDataUrl: canvas.current.toDataURL("image/png") });
    } catch {
      setError({ id: "ui.icon.decode_failed" });
    }
  }

  return (<div className="application-icon-settings" aria-labelledby={UI_TARGETS.applicationIconLabel}>
    <h4 id={UI_TARGETS.applicationIconLabel}>{text({ id: "ui.icon" })}</h4>
    <div className="application-icon-editor">
      <div className="application-icon-crop-stage" data-empty={!source}>
        <canvas ref={canvas} width={ICON_CROP.size} height={ICON_CROP.size} aria-label={text({ id: "ui.icon.crop_preview" })} onPointerDown={(event) => {
          if (!source || disabled || drag.current) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
        }} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
        {!source && (<button className="application-icon-crop-empty" type="button" disabled={disabled} onClick={() => input.current?.click()}>{text({ id: "ui.icon.pick_image" })}</button>)}
        {source && (<small className="application-icon-crop-hint">{text({ id: "ui.icon.drag" })}</small>)}
      </div>
      <div className="application-icon-controls">
        <div className="application-icon-choices">
          {ICON_CHOICES.map((choice) => {
            const image = choice === "default" ? LOGO_URL : preview;
            const label = text({ id: choice === "default" ? "ui.icon.default" : "ui.icon.custom" });
            return (<div key={choice} className="application-icon-choice-slot" data-custom={choice === "custom"}>
              <button id={choice === "default" ? UI_TARGETS.applicationIcon : undefined} type="button" className="application-icon-choice" aria-pressed={icon.selection === choice} disabled={disabled || (choice === "custom" && icon.customRevision === 0)} onClick={() => void apply({ action: "select", selection: choice })}>
                <span className="application-icon-preview">{image ? (<img src={image} alt="" />) : (<span>{text({ id: "ui.icon.empty" })}</span>)}</span>
                <strong>{label}</strong>
              </button>
              {choice === "custom" && (<button className="quiet-button application-icon-pick" type="button" aria-label={text({ id: "ui.icon.pick_image" })} disabled={disabled} onClick={() => input.current?.click()}>{text({ id: "ui.icon.pick" })}</button>)}
            </div>);
          })}
        </div>
        <input ref={input} type="file" accept="image/*" hidden disabled={disabled} onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void load(file);
        }} />
        <span className="application-icon-file-name" aria-live="polite" title={source?.name}>{source?.name ?? text({ id: "ui.icon.no_image" })}</span>
        {source?.gif && (<label className="field"><span>{text({
          id: "ui.icon.gif_frame",
          params: { frame: source.frame + 1, count: source.gif.metadata.frameCount }
        })}</span><input key={source.frame} type="number" min={1} max={source.gif.metadata.frameCount} step={1} defaultValue={source.frame + 1} disabled={disabled} onBlur={(event) => {
          const frame = event.currentTarget.valueAsNumber;
          event.currentTarget.value = String(source.frame + 1);
          void selectFrame(frame - 1);
        }} onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }} /></label>)}
        <label className="field"><span>{text({ id: "ui.icon.zoom" })}</span><input type="range" min={ICON_CROP.zoomMin} max={ICON_CROP.zoomMax} step={ICON_CROP.zoomStep} value={crop.zoom} disabled={disabled || !source} onChange={(event) => adjust({ zoom: event.currentTarget.valueAsNumber })} /></label>
        <label className="field"><span>{text({ id: "ui.icon.rotation" })}</span><input type="range" min={ICON_CROP.rotationMin} max={ICON_CROP.rotationMax} step={ICON_CROP.rotationStep} value={crop.rotation} disabled={disabled || !source} onChange={(event) => adjust({ rotation: event.currentTarget.valueAsNumber })} /></label>
        <div className="settings-actions application-icon-actions">
          <button className="quiet-button" type="button" disabled={disabled || !source} onClick={() => setCrop(INITIAL_CROP)}>{text({ id: "ui.icon.reset_crop" })}</button>
          <button className="quiet-button" type="button" disabled={disabled || !source} onClick={() => void save()}>{text({ id: "ui.icon.save" })}</button>
        </div>
      </div>
      {error && (<p className="application-icon-error" role="alert">{text(error)}</p>)}
    </div>
  </div>);
}
