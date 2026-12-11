/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GIF_FRAME_INPUT, gifFrameInputMaximum } from "../../../../config/settings/image/application-icon";

import { TooltipTarget } from "../../../components/overlays/contextual-help";
import { useEffect, useRef, useState } from "react";
import { GIF_MIME } from "../../../../config/settings/image/application-icon";
import { BACKGROUND_MODES, encodeBackgroundGif, isBackgroundMode, KEEP_THEME_BACKGROUND } from "../../../../config/settings/theme/theme-background";
import { isThemeVisualValue } from "../../../../config/settings/theme/theme-visuals";
import { APPEARANCE_SETTINGS } from "../../../../config/settings/appearance/appearance-definition";
import { RENDERER_OPERATION } from "../../../../config/ipc/operations/renderer-operation";
import { UI_TARGETS } from "../../../../config/ui/navigation/navigation";
import { reportRendererOperation } from "../../../client/state/transport";
import { createBackgroundPreview, prepareBackgroundFile, reportBackgroundFailure } from "../../../client/images/appearance-image";
import type { BackgroundFileResult, BackgroundPreview } from "../../../client/images/appearance-image";
import { ThemeVisualField } from "./theme-visuals";
import { SettingsSection } from "../../../components/settings/settings-section";
import { SettingTiming } from "../../../components/settings/setting-timing";
import type { SettingsProps } from "../../../client/settings/settings-types";

type Props = Pick<SettingsProps, "appearance" | "backgroundPreview" | "text" | "changeBackground" | "busy">;

export function ThemeBackgroundSettings(props: Props) {
  const { backgroundMode, visuals } = props.appearance;
  return <BackgroundFields key={JSON.stringify([backgroundMode, visuals.backgroundBrightness, visuals.backgroundBlur])} {...props} />;
}

function BackgroundFields({ appearance, backgroundPreview, text, changeBackground, busy }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const [draft, setDraft] = useState<BackgroundPreview | null>(null);
  const [mode, setMode] = useState(appearance.backgroundMode);
  const [brightness, setBrightness] = useState(String(appearance.visuals.backgroundBrightness));
  const [blur, setBlur] = useState(String(appearance.visuals.backgroundBlur));
  const [loading, setLoading] = useState(false);

  const dirty = draft !== null || mode !== appearance.backgroundMode || brightness !== String(appearance.visuals.backgroundBrightness) || blur !== String(appearance.visuals.backgroundBlur);
  const visuals = { backgroundBrightness: brightness.trim() ? Number(brightness) : NaN, backgroundBlur: blur.trim() ? Number(blur) : NaN };

  const valid = isThemeVisualValue("backgroundBrightness", visuals.backgroundBrightness) && isThemeVisualValue("backgroundBlur", visuals.backgroundBlur);
  const preview = draft ?? backgroundPreview;
  const gif = preview?.source.mime === GIF_MIME ? preview.source : null;
  const frameCount = gif?.metadata.frameCount ?? (preview ? 1 : 0);
  const frameNumber = frameCount ? (gif?.frame ?? 0) + 1 : 0;
  const canSelectFrame = gif !== null && frameCount > 1;
  const animated = gif?.animated ?? false;
  const disabled = busy || loading;
  const hasImage = appearance.backgroundImage !== null;
  const pickImage = text({ id: "ui.icon.pick_image" });

  useEffect(() => {
    request.current += 1;

    setDraft(null);
    setLoading(false);

    return () => {
      request.current += 1;
    };
  }, [appearance.backgroundImage]);

  useEffect(() => () => {
    if (draft) URL.revokeObjectURL(draft.url);
  }, [draft]);

  async function prepare(getPreview: () => Promise<BackgroundFileResult>) {
    const current = ++request.current;
    setLoading(true);

    try {
      const result = await getPreview();
      if (current !== request.current) {
        if (result.ok) URL.revokeObjectURL(result.value.url);
        return;
      }

      if (result.ok) setDraft(result.value);
      else reportBackgroundFailure(result.reason, result.error);
    } catch (error) {
      if (current === request.current) reportBackgroundFailure(undefined, error);
    } finally {
      if (current === request.current) setLoading(false);
    }
  }

  function load(file: File) {
    return prepare(() => prepareBackgroundFile(file));
  }

  function changeGif(frame: number, animated: boolean) {
    if (disabled || !gif || !Number.isInteger(frame) || frame < 0 || frame >= gif.metadata.frameCount) return;
    if (frame === gif.frame && animated === gif.animated) return;

    return prepare(async () => {
      const data = encodeBackgroundGif(gif.data, frame, animated);
      const next = data ? await createBackgroundPreview(data) : null;
      return next ? { ok: true, value: next } : { ok: false, reason: "decode_failed" };
    });
  }

  function cancel() {
    request.current += 1;

    setLoading(false);
    setDraft(null);
    setMode(appearance.backgroundMode);
    setBrightness(String(appearance.visuals.backgroundBrightness));
    setBlur(String(appearance.visuals.backgroundBlur));

    reportRendererOperation(RENDERER_OPERATION.backgroundCancelled);
  }

  async function remove() {
    if (disabled || !hasImage) return;

    const { backgroundBrightness, backgroundBlur } = appearance.visuals;
    const current = request.current;

    const saved = await changeBackground({
      data: null,
      backgroundMode: appearance.backgroundMode,
      visuals: { backgroundBrightness, backgroundBlur }
    });

    if (saved && current === request.current) setDraft(null);
  }

  async function apply() {
    if (disabled || !valid || !dirty) return;

    const current = request.current;

    const saved = await changeBackground({ data: draft?.data ?? KEEP_THEME_BACKGROUND, backgroundMode: mode, visuals });

    if (saved && current === request.current) setDraft(null);
  }

  return (<SettingsSection category="theme" section="background" text={text} titleAction={<SettingTiming timing={APPEARANCE_SETTINGS.backgroundImage.timing} text={text} description={{ id: "ui.theme.background.image.help" }} />}>
    <div className="theme-background-editor">
      <div className="theme-background-preview-column">
        <div className="application-icon-crop-stage theme-background-stage">
          <input ref={input} type="file" accept="image/*" hidden disabled={disabled} onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";

            if (file) void load(file);
          }} />
          <TooltipTarget description={pickImage}><button id={UI_TARGETS.themeBackground} className="application-icon-crop-empty theme-background-picker" type="button" aria-label={pickImage} disabled={disabled} onClick={() => input.current?.click()}>
            {preview ? <img src={preview.url} alt={text({ id: "ui.theme.background.preview" })} /> : pickImage}
          </button></TooltipTarget>
        </div>
      </div>
      <div className="settings-category-fields">
        <button className="quiet-button" type="button" disabled={disabled || !hasImage} onClick={() => void remove()}>{text({ id: "ui.theme.background.remove" })}</button>
        <label className="field">
          <span>{text({
            id: "ui.icon.gif_frame",
            params: { frame: frameNumber, count: frameCount }
          })}</span>
          <input id={UI_TARGETS.themeBackgroundFrame} key={frameNumber} type="number" min={GIF_FRAME_INPUT.minimum} max={gifFrameInputMaximum(frameCount)} step={GIF_FRAME_INPUT.step} defaultValue={frameNumber || ""} disabled={disabled || !canSelectFrame} onBlur={(event) => {
            const frame = event.currentTarget.valueAsNumber;
            event.currentTarget.value = frameNumber ? String(frameNumber) : "";

            void changeGif(frame - GIF_FRAME_INPUT.minimum, animated);
          }} onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }} />
        </label>
        <div className="field">
          <span className="contextual-help-anchor">
            <span id={UI_TARGETS.themeBackgroundPlay}>{text({ id: "ui.theme.background.gif.play" })}</span>
            <SettingTiming timing={APPEARANCE_SETTINGS.backgroundImage.timing} text={text} description={{ id: "ui.theme.background.gif.help" }} />
          </span>
          <button className="setting-switch" type="button" role="switch" aria-checked={animated} aria-labelledby={UI_TARGETS.themeBackgroundPlay} disabled={disabled || !canSelectFrame} onClick={() => void changeGif(frameNumber - 1, !animated)}>
            <span className="setting-switch-track" aria-hidden="true" />
            <span>{text({ id: animated ? "ui.enabled" : "ui.disabled" })}</span>
          </button>
        </div>
        <form className="settings-framed-column theme-background-fields" onSubmit={(event) => {
          event.preventDefault();

          void apply();
        }}>
          <div className="field">
            <span className="contextual-help-anchor">
              <label htmlFor={UI_TARGETS.themeBackgroundMode}>{text({ id: "ui.theme.background.mode" })}</label>
              <SettingTiming timing={APPEARANCE_SETTINGS.backgroundMode.timing} text={text} description={{ id: "ui.theme.background.mode.help" }} />
            </span>
            <select id={UI_TARGETS.themeBackgroundMode} value={mode} disabled={busy} onChange={(event) => {
              const next = event.currentTarget.value;

              if (isBackgroundMode(next)) setMode(next);
            }}>{BACKGROUND_MODES.map((value) => <option key={value} value={value}>{text({ id: `ui.theme.background.mode.${value}` })}</option>)}</select>
          </div>
          <ThemeVisualField visual="backgroundBrightness" value={brightness} text={text} busy={busy} change={setBrightness} />
          <ThemeVisualField visual="backgroundBlur" value={blur} text={text} busy={busy} change={setBlur} />
          <div className="settings-paired-actions settings-paired-actions--label-gap">
            <button className="quiet-button" type="submit" disabled={disabled || !valid || !dirty}>{text({ id: "ui.desktop.apply" })}</button>
            <button className="quiet-button" type="button" disabled={busy || (!loading && !dirty)} onClick={cancel}>{text({ id: "ui.cancel" })}</button>
          </div>
        </form>
      </div>
    </div>
  </SettingsSection>);
}
