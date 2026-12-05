/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useRef, useState } from "react";
import { PNG_MIME } from "../../../config/settings/application-icon";
import { BACKGROUND_MODES, isBackgroundMode, KEEP_THEME_BACKGROUND, THEME_IMAGE_LIMITS, themeImageDimensions } from "../../../config/settings/theme-background";
import type { ThemeBackgroundEdit } from "../../../config/settings/theme-background";
import { isThemeVisualValue } from "../../../config/settings/theme-visuals";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { RENDERER_OPERATION } from "../../../config/ipc/renderer-operation";
import { UI_TARGETS } from "../../../config/ui/navigation";
import { desktop, reportClientFailure, reportRendererOperation } from "../../client/transport";
import { ThemeVisualField } from "./theme-visuals";
import { SettingsSection } from "../../components/settings-section";
import { SettingTiming } from "../../components/setting-timing";
import type { SettingsProps } from "../../client/settings-types";

type Props = Pick<SettingsProps, "appearance" | "backgroundPreview" | "text" | "changeBackground" | "busy">;

async function normalize(file: File): Promise<ArrayBuffer | null> {
  if (file.size > THEME_IMAGE_LIMITS.bytes) return null;
  const image = await createImageBitmap(file);
  try {
    if (image.width * image.height > THEME_IMAGE_LIMITS.pixels) return null;
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    if (!context) return null;
    context.drawImage(image, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, PNG_MIME));
    const data = await blob?.arrayBuffer();
    return data && themeImageDimensions(data) ? data : null;
  } finally {
    image.close();
  }
}

export function ThemeBackgroundSettings(props: Props) {
  const { backgroundMode, visuals } = props.appearance;
  return <BackgroundFields key={JSON.stringify([backgroundMode, visuals.backgroundBrightness, visuals.backgroundBlur])} {...props} />;
}

function BackgroundFields({ appearance, backgroundPreview, text, changeBackground, busy }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const [draft, setDraft] = useState<Exclude<ThemeBackgroundEdit["data"], null>>(KEEP_THEME_BACKGROUND);
  const [preview, setPreview] = useState<string | null>(null);
  const [mode, setMode] = useState(appearance.backgroundMode);
  const [brightness, setBrightness] = useState(String(appearance.visuals.backgroundBrightness));
  const [blur, setBlur] = useState(String(appearance.visuals.backgroundBlur));
  const [loading, setLoading] = useState(false);
  const dirty = draft !== KEEP_THEME_BACKGROUND || mode !== appearance.backgroundMode || brightness !== String(appearance.visuals.backgroundBrightness) || blur !== String(appearance.visuals.backgroundBlur);
  const visuals = { backgroundBrightness: brightness.trim() ? Number(brightness) : NaN, backgroundBlur: blur.trim() ? Number(blur) : NaN };
  const valid = isThemeVisualValue("backgroundBrightness", visuals.backgroundBrightness) && isThemeVisualValue("backgroundBlur", visuals.backgroundBlur);
  const source = draft === KEEP_THEME_BACKGROUND ? backgroundPreview?.url : preview;
  const hasImage = appearance.backgroundImage !== null;

  useEffect(() => {
    request.current += 1;
    setDraft(KEEP_THEME_BACKGROUND);
    setLoading(false);

    return () => {
      request.current += 1;
    };
  }, [appearance.backgroundImage]);

  useEffect(() => {
    if (!(draft instanceof ArrayBuffer)) {
      setPreview(null);
      return;
    }

    const url = URL.createObjectURL(new Blob([draft], { type: PNG_MIME }));
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [draft]);

  async function load(file: File) {
    const current = ++request.current;
    setLoading(true);

    try {
      const data = await normalize(file);
      if (current !== request.current) return;
      if (data === null) await desktop.reportClientFailure("error.theme.background.invalid");
      else setDraft(data);
    } catch {
      if (current === request.current) await desktop.reportClientFailure("error.theme.background.invalid").catch(reportClientFailure);
    } finally {
      if (current === request.current) setLoading(false);
    }
  }

  function cancel() {
    request.current += 1;
    setLoading(false);
    setDraft(KEEP_THEME_BACKGROUND);
    setMode(appearance.backgroundMode);
    setBrightness(String(appearance.visuals.backgroundBrightness));
    setBlur(String(appearance.visuals.backgroundBlur));
    reportRendererOperation(RENDERER_OPERATION.backgroundCancelled);
  }

  async function remove() {
    if (busy || loading || !hasImage) return;
    const { backgroundBrightness, backgroundBlur } = appearance.visuals;
    const current = request.current;
    const saved = await changeBackground({
      data: null,
      backgroundMode: appearance.backgroundMode,
      visuals: { backgroundBrightness, backgroundBlur }
    });
    if (saved && current === request.current) setDraft(KEEP_THEME_BACKGROUND);
  }

  async function apply() {
    if (busy || loading || !valid || !dirty) return;
    const current = request.current;
    const saved = await changeBackground({ data: draft, backgroundMode: mode, visuals });
    if (saved && current === request.current) setDraft(KEEP_THEME_BACKGROUND);
  }

  return (<SettingsSection category="theme" section="background" text={text} titleAction={<SettingTiming timing={APPEARANCE_SETTINGS.backgroundImage.timing} text={text} description={{ id: "ui.theme.background.image.help" }} />}>
    <div className="theme-background-editor">
      <div className="application-icon-crop-stage theme-background-stage">
        <input ref={input} type="file" accept="image/*" hidden disabled={busy || loading} onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";

          if (file) void load(file);
        }} />
        <button id={UI_TARGETS.themeBackground} className="application-icon-crop-empty theme-background-picker" type="button" aria-label={text({ id: "ui.icon.pick_image" })} title={text({ id: "ui.icon.pick_image" })} disabled={busy || loading} onClick={() => input.current?.click()}>
          {source ? <img src={source} alt={text({ id: "ui.theme.background.preview" })} /> : text({ id: "ui.icon.pick_image" })}
        </button>
      </div>
      <div className="settings-category-fields">
        <button className="quiet-button" type="button" disabled={busy || loading || !hasImage} onClick={() => void remove()}>{text({ id: "ui.theme.background.remove" })}</button>
        <form className="settings-framed-column theme-background-fields" onSubmit={(event) => {
          event.preventDefault();
          void apply();
        }}>
          <div className="field">
            <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.themeBackgroundMode}>{text({ id: "ui.theme.background.mode" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.backgroundMode.timing} text={text} description={{ id: "ui.theme.background.mode.help" }} /></span>
            <select id={UI_TARGETS.themeBackgroundMode} value={mode} disabled={busy} onChange={(event) => {
              const next = event.currentTarget.value;
              if (isBackgroundMode(next)) setMode(next);
            }}>{BACKGROUND_MODES.map((value) => <option key={value} value={value}>{text({ id: `ui.theme.background.mode.${value}` })}</option>)}</select>
          </div>
          <ThemeVisualField visual="backgroundBrightness" value={brightness} text={text} busy={busy} change={setBrightness} />
          <ThemeVisualField visual="backgroundBlur" value={blur} text={text} busy={busy} change={setBlur} />
          <div className="settings-paired-actions settings-paired-actions--label-gap">
            <button className="quiet-button" type="submit" disabled={busy || loading || !valid || !dirty}>{text({ id: "ui.desktop.apply" })}</button>
            <button className="quiet-button" type="button" disabled={busy || (!loading && !dirty)} onClick={cancel}>{text({ id: "ui.cancel" })}</button>
          </div>
        </form>
      </div>
    </div>
  </SettingsSection>);
}
