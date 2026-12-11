/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GIF_FRAME_INPUT, gifFrameInputMaximum } from "../../../../config/settings/image/application-icon";

import { GIF_MIME } from "../../../../config/settings/image/application-icon";
import type { Crop } from "../../../../config/settings/image/application-icon";
import { INITIAL_CROP } from "../../../../config/settings/image/icon-crop";
import type { ImageDimensions } from "../../../../config/settings/image/icon-crop";
import { encodeSplashImage } from "../../../../config/settings/splash/splash-image";
import { encodeBackgroundGif } from "../../../../config/settings/theme/theme-background";
import { isSplashGifSpeed, SPLASH_GIF_REPETITION_MODES, SPLASH_GIF_COUNTS, isSplashGifRepetition } from "../../../../config/settings/splash/splash";
import { ImageCropControls } from "../../../components/icons/crop-controls";
import { useIconEditor } from "../../../client/icons/editor";
import type { EditorSource } from "../../../client/icons/editor";
import { TooltipTarget } from "../../../components/overlays/contextual-help";
import { backgroundFrameBlob } from "../../../client/images/appearance-image";
import type { BackgroundPreview } from "../../../client/images/appearance-image";
import { reportIconFailure, reportRendererOperation } from "../../../client/state/transport";
import { RENDERER_OPERATION } from "../../../../config/ipc/operations/renderer-operation";
import { APPEARANCE_SETTINGS } from "../../../../config/settings/appearance/appearance-definition";
import { UI_TARGETS } from "../../../../config/ui/navigation/navigation";
import { SettingTiming } from "../../../components/settings/setting-timing";
import type { SettingsProps } from "../../../client/settings/settings-types";

function reportSplashImageFailure(_id?: Parameters<typeof reportIconFailure>[0], error?: unknown) {
  reportIconFailure("error.splash.image.invalid", error);
}

type DedicatedProps = Pick<SettingsProps, "appearance" | "icon" | "iconPreview" | "text" | "busy" | "change" | "changeSplashImage"> & {
  saved: BackgroundPreview | null;
  target: ImageDimensions
};

export function DedicatedSplashEditor({ saved, appearance, icon, iconPreview, text, busy, change, changeSplashImage, target }: DedicatedProps) {
  async function saveImage(source: EditorSource, crop: Crop, isCurrent: () => boolean) {
    const data = source.gif ? encodeBackgroundGif(await source.file.arrayBuffer(), source.frame, false) : await (await backgroundFrameBlob(source.bitmap))?.arrayBuffer();
    if (!isCurrent()) return false;

    const asset = data && encodeSplashImage(data, { name: source.name, crop });
    if (!asset) {
      reportSplashImageFailure();
      return false;
    }

    return changeSplashImage("splashImage", asset);
  }

  const { input, canvas, editor, controls, source, crop, disabled, fileName, load, selectFrame, adjust, beginDrag, move, finish, save, reset } = useIconEditor(null, null, busy, { target, saveImage, reportFailure: reportSplashImageFailure });
  const registered = saved?.source;
  const registeredGif = registered?.mime === GIF_MIME ? registered : null;
  const fallbackGif = appearance.splashImage === null && icon.selection === "custom" ? iconPreview?.animation : null;
  const frameCount = source ? source.gif?.metadata.frameCount ?? 1 : registeredGif?.metadata.frameCount ?? (registered ? 1 : fallbackGif?.metadata.frameCount ?? 0);
  const frameNumber = frameCount ? (source?.frame ?? registeredGif?.frame ?? fallbackGif?.frame ?? 0) + 1 : 0;
  const canAnimateSplash = frameCount > 1;
  const canSelectFrame = canAnimateSplash && Boolean(source ? source.gif : registeredGif);
  const splashAnimated = canAnimateSplash && appearance.playSplashGif;
  const repetition = appearance.splashGifRepetition;
  const repetitionMode = typeof repetition === "number" ? repetition === SPLASH_GIF_COUNTS.once ? "once" : "count" : repetition;
  const savedName = registered && "name" in registered ? registered.name : null;
  const pick = text({ id: "ui.icon.pick_image" });

  function editRegistered(selectedFrame?: number) {
    if (!registered) return;

    const frame = registered.mime === GIF_MIME ? selectedFrame ?? registered.frame : 0;
    const savedCrop = "crop" in registered ? registered.crop : null;
    void load(new File([registered.data], savedName ?? "", { type: registered.mime }), { frame, crop: savedCrop ?? INITIAL_CROP, playSidebar: false });
  }

  async function remove() {
    if (appearance.splashImage === null) {
      reset();
      reportRendererOperation(RENDERER_OPERATION.splashImageCancelled);
    } else if (await changeSplashImage("splashImage", null)) reset();
  }

  return (<div className="application-icon-settings">
    <div className="contextual-help-anchor">
      <span>{text({ id: "ui.splash.image" })}</span>
      <SettingTiming timing={APPEARANCE_SETTINGS.splashImage.timing} text={text} description={{ id: "ui.splash.image.help" }} />
    </div>
    <div ref={editor} className="application-icon-editor">
      <div className="application-icon-crop-stage" data-empty={!source} style={{ aspectRatio: `${target.width} / ${target.height}` }}>
        <canvas ref={canvas} width={target.width} height={target.height} aria-label={text({ id: "ui.splash.image.preview" })} onPointerDown={beginDrag} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
        {!source && <TooltipTarget description={pick}><button id={UI_TARGETS.splashImage} className="application-icon-crop-empty theme-background-picker" type="button" aria-label={pick} disabled={disabled} onClick={() => input.current?.click()}>{saved ? <img src={saved.url} alt={text({ id: "ui.splash.image.preview" })} /> : pick}</button></TooltipTarget>}
        <span className="application-icon-crop-hint">{text({ id: "ui.icon.drag" })}</span>
      </div>
      <div ref={controls} className="application-icon-controls">
        <input ref={input} type="file" accept="image/*" hidden disabled={disabled} onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";

          if (file) void load(file);
        }} />
        <button className="quiet-button" type="button" disabled={disabled || (!source && appearance.splashImage === null)} onClick={() => void remove()}>{text({ id: "ui.theme.background.remove" })}</button>
        <div className="settings-section-title--with-action">
          <h3>{text({ id: "ui.settings.section.splash.gif" })}</h3>
          {!source && registeredGif && <button className="quiet-button application-icon-edit" type="button" disabled={disabled} onClick={() => editRegistered()}>{text({ id: "ui.icon.edit_gif" })}</button>}
        </div>
        <div className="settings-framed-column settings-independent-frame">
          <div className="field">
            <span className="contextual-help-anchor"><span id={UI_TARGETS.playSplashGifLabel}>{text({ id: "ui.play_splash_gif" })}</span><SettingTiming timing={APPEARANCE_SETTINGS.playSplashGif.timing} text={text} description={{ id: "ui.help.splash_gif" }} /></span>
            <button id={UI_TARGETS.playSplashGif} className="setting-switch" type="button" role="switch" aria-checked={splashAnimated} aria-labelledby={UI_TARGETS.playSplashGifLabel} disabled={disabled || !appearance.showSplash || !canAnimateSplash} onClick={() => change({ ...appearance, playSplashGif: !appearance.playSplashGif })}>
              <span className="setting-switch-track" aria-hidden="true" />
              <span>{text({ id: splashAnimated ? "ui.enabled" : "ui.disabled" })}</span>
            </button>
          </div>
          <label className="field">
            <span>{text({
              id: "ui.icon.gif_frame",
              params: { frame: frameNumber, count: frameCount }
            })}</span>
            <input key={frameNumber} type="number" min={GIF_FRAME_INPUT.minimum} max={gifFrameInputMaximum(frameCount)} step={GIF_FRAME_INPUT.step} defaultValue={frameNumber || ""} disabled={disabled || !canSelectFrame} onBlur={(event) => {
              const frame = event.currentTarget.valueAsNumber;
              event.currentTarget.value = frameNumber ? String(frameNumber) : "";

              if (!Number.isInteger(frame) || frame < GIF_FRAME_INPUT.minimum || frame > frameCount || frame === frameNumber) return;
              if (source) void selectFrame(frame - GIF_FRAME_INPUT.minimum);
              else editRegistered(frame - GIF_FRAME_INPUT.minimum);
            }} onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }} />
          </label>
          <div className="field">
            <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.splashGifSpeed}>{text({ id: "ui.splash.gifSpeed" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.splashGifSpeed.timing} text={text} description={{ id: "ui.splash.gifSpeed.help" }} /></span>
            <input id={UI_TARGETS.splashGifSpeed} key={appearance.splashGifSpeed} type="number" step="any" defaultValue={appearance.splashGifSpeed} disabled={disabled || !appearance.showSplash || !splashAnimated} onBlur={(event) => {
              const speed = event.currentTarget.valueAsNumber;
              event.currentTarget.value = String(appearance.splashGifSpeed);
              if (isSplashGifSpeed(speed) && speed !== appearance.splashGifSpeed) change({ ...appearance, splashGifSpeed: speed });
            }} onKeyDown={(event) => {
              if (event.key === "Escape") event.currentTarget.value = String(appearance.splashGifSpeed);
              if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
            }} />
          </div>
          <div className="field">
            <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.splashGifRepetition}>{text({ id: "ui.splash.gifRepetition" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.splashGifRepetition.timing} text={text} description={{ id: "ui.splash.gifRepetition.help" }} /></span>
            <select id={UI_TARGETS.splashGifRepetition} value={repetitionMode} disabled={disabled || !appearance.showSplash || !splashAnimated} onChange={(event) => {
              const mode = event.currentTarget.value;
              const next = mode === "once" ? SPLASH_GIF_COUNTS.once : mode === "count" ? SPLASH_GIF_COUNTS.customInitial : mode;
              if (isSplashGifRepetition(next)) change({ ...appearance, splashGifRepetition: next });
            }}>{SPLASH_GIF_REPETITION_MODES.map((mode) => <option key={mode} value={mode}>{text({ id: `ui.splash.gifRepetition.${mode}` })}</option>)}</select>
          </div>
          <label className="field">
            <span>{text({ id: "ui.splash.gifRepetition.countLabel" })}</span>
            <input key={String(repetition)} type="number" min={SPLASH_GIF_COUNTS.customInitial} step={SPLASH_GIF_COUNTS.step} defaultValue={typeof repetition === "number" ? repetition : ""} disabled={disabled || !appearance.showSplash || !splashAnimated || repetitionMode !== "count"} onBlur={(event) => {
              const count = event.currentTarget.valueAsNumber;
              event.currentTarget.value = typeof repetition === "number" ? String(repetition) : "";
              if (isSplashGifRepetition(count) && count >= SPLASH_GIF_COUNTS.customInitial && count !== repetition) change({ ...appearance, splashGifRepetition: count });
            }} onKeyDown={(event) => {
              if (event.key === "Escape") event.currentTarget.value = typeof repetition === "number" ? String(repetition) : "";
              if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
            }} />
          </label>
        </div>
        <div className="application-icon-file-row">
          <TooltipTarget description={fileName ?? savedName ?? undefined}><button id={source ? UI_TARGETS.splashImage : undefined} className="application-icon-file-name splash-file-picker" type="button" aria-label={pick} disabled={disabled} onClick={() => input.current?.click()}>{fileName ?? savedName ?? text({ id: "ui.icon.no_image" })}</button></TooltipTarget>
          {!source && registered && !registeredGif && <button className="quiet-button application-icon-edit" type="button" disabled={disabled} onClick={() => editRegistered()}>{text({ id: "ui.splash.image.edit" })}</button>}
        </div>
        <ImageCropControls crop={source ? crop : registered && "crop" in registered ? registered.crop ?? INITIAL_CROP : INITIAL_CROP} disabled={disabled || !source} adjust={adjust} text={text} zoomId={UI_TARGETS.splashZoom} rotationId={UI_TARGETS.splashRotation} />
        <div className="settings-actions application-icon-actions">
          <button className="quiet-button" type="button" disabled={disabled || !source} onClick={() => void save()}>{text({ id: "ui.icon.save" })}</button>
        </div>
      </div>
    </div>
  </div>);
}
