/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { ICON_CHOICES, ICON_CROP } from "../../config/settings/application-icons";
import type { ApplicationIconState, Crop, IconCommand } from "../../config/settings/application-icons";
import { iconUrl, LOGO_URL } from "../../config/ui/assets";
import { UI_TARGETS } from "../../config/ui/navigation";
import type { Message } from "../../config/shared/messages/types";
import { constrainCrop, INITIAL_CROP } from "../../config/settings/icon-crop";
import { drawIconCrop } from "../client/icon-crop";
import type { IconAsset, RegisteredGif } from "../client/application-icon";
import { isGif } from "../../config/settings/gif";
import { decodeGifFrame, openGif } from "../client/gif-icon";
import type { GifSource } from "../client/gif-icon";

type Props = {
  icon: ApplicationIconState;
  preview: IconAsset | null;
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
  const editor = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const loading = useRef(0);
  const drag = useRef<Drag | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [crop, setCrop] = useState<Crop>(INITIAL_CROP);
  const [decoding, setDecoding] = useState(false);
  const [playSidebar, setPlaySidebar] = useState(true);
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
      if (layout.style.getPropertyValue("--application-icon-preview-size") !== size) layout.style.setProperty("--application-icon-preview-size", size);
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
      const animated = isGif(new Uint8Array(await file.slice(0, 6).arrayBuffer()));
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
      setPlaySidebar(registered?.playSidebar ?? true);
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
      const pngDataUrl = canvas.current.toDataURL("image/png");
      const animation = source.gif ? { data: await source.gif.file.arrayBuffer(), name: source.name, frame: source.frame, crop, playSidebar } : null;
      if (sequence !== loading.current) return;
      await apply({ action: "save", pngDataUrl, animation });
    } catch {
      if (sequence === loading.current) setError({ id: "ui.icon.decode_failed" });
    } finally {
      if (sequence === loading.current) setDecoding(false);
    }
  }

  return (<div className="application-icon-settings" aria-labelledby={UI_TARGETS.applicationIconLabel}>
    <h4 id={UI_TARGETS.applicationIconLabel}>{text({ id: "ui.icon" })}</h4>
    <div ref={editor} className="application-icon-editor">
      <div className="application-icon-crop-stage" data-empty={!source}>
        <canvas ref={canvas} width={ICON_CROP.size} height={ICON_CROP.size} aria-label={text({ id: "ui.icon.crop_preview" })} onPointerDown={(event) => {
          if (!source || disabled || drag.current) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
        }} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
        {!source && (<button className="application-icon-crop-empty" type="button" disabled={disabled} onClick={() => input.current?.click()}>{text({ id: "ui.icon.pick_image" })}</button>)}
        {source && (<small className="application-icon-crop-hint">{text({ id: "ui.icon.drag" })}</small>)}
      </div>
      <div ref={controls} className="application-icon-controls">
        <div className="application-icon-choices">
          {ICON_CHOICES.map((choice) => {
            const image = choice === "default" ? LOGO_URL : preview?.url;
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
        <div className="application-icon-file-row">
          <span className="application-icon-file-name" aria-live="polite" title={fileName}>{fileName ?? text({ id: "ui.icon.no_image" })}</span>
          {!source && registered && (<button className="quiet-button application-icon-edit" type="button" disabled={disabled} onClick={() => void load(registered.file, registered)}>{text({ id: "ui.icon.edit_gif" })}</button>)}
        </div>
        <label className="field"><span>{text({
          id: "ui.icon.gif_frame",
          params: { frame: frameNumber, count: frameCount }
        })}</span><input key={frameNumber} type="number" min={1} max={Math.max(1, frameCount)} step={1} defaultValue={frameNumber || ""} disabled={disabled || !canSelectFrame} onBlur={(event) => {
          const frame = event.currentTarget.valueAsNumber;
          event.currentTarget.value = frameNumber ? String(frameNumber) : "";
          void selectFrame(frame - 1);
        }} onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }} /></label>
        <div className="field"><span id={UI_TARGETS.animateIconLabel}>{text({ id: "ui.icon.animate_sidebar" })}</span><button className="setting-switch" type="button" role="switch" aria-checked={sidebarAnimated} aria-labelledby={UI_TARGETS.animateIconLabel} disabled={disabled || !canSelectFrame} onClick={() => setPlaySidebar((current) => !current)}><span className="setting-switch-track" aria-hidden="true" /><span>{text({ id: sidebarAnimated ? "ui.enabled" : "ui.disabled" })}</span></button></div>
        <div className="field">
          <label htmlFor={UI_TARGETS.iconZoom}>{text({ id: "ui.icon.zoom" })}</label>
          <div className="application-icon-slider">
            <input id={UI_TARGETS.iconZoom} type="range" min={ICON_CROP.zoomMin} max={ICON_CROP.zoomMax} step={ICON_CROP.zoomStep} value={crop.zoom} disabled={disabled || !source} onChange={(event) => adjust({ zoom: event.currentTarget.valueAsNumber })} />
            <button className="quiet-button application-icon-undo" type="button" aria-label={text({ id: "ui.icon.reset_zoom" })} title={text({ id: "ui.icon.reset_zoom" })} disabled={disabled || !source || crop.zoom === INITIAL_CROP.zoom} onClick={() => adjust({ zoom: INITIAL_CROP.zoom })}><img src={iconUrl("undo")} alt="" aria-hidden="true" /></button>
          </div>
        </div>
        <div className="field">
          <label htmlFor={UI_TARGETS.iconRotation}>{text({ id: "ui.icon.rotation" })}</label>
          <div className="application-icon-slider">
            <input id={UI_TARGETS.iconRotation} type="range" min={ICON_CROP.rotationMin} max={ICON_CROP.rotationMax} step={ICON_CROP.rotationStep} value={crop.rotation} disabled={disabled || !source} onChange={(event) => adjust({ rotation: event.currentTarget.valueAsNumber })} />
            <button className="quiet-button application-icon-undo" type="button" aria-label={text({ id: "ui.icon.reset_rotation" })} title={text({ id: "ui.icon.reset_rotation" })} disabled={disabled || !source || crop.rotation === INITIAL_CROP.rotation} onClick={() => adjust({ rotation: INITIAL_CROP.rotation })}><img src={iconUrl("undo")} alt="" aria-hidden="true" /></button>
          </div>
        </div>
        <div className="settings-actions application-icon-actions">
          <button className="quiet-button" type="button" disabled={disabled || !source} onClick={() => void save()}>{text({ id: "ui.icon.save" })}</button>
        </div>
      </div>
      {error && (<p className="application-icon-error" role="alert">{text(error)}</p>)}
    </div>
  </div>);
}
