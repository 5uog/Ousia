/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useRef, useState } from "react";
import { PNG_MIME } from "../../../config/settings/application-icon";
import { BACKGROUND_MODES, isBackgroundMode, THEME_IMAGE_LIMITS, themeImageDimensions } from "../../../config/settings/theme-background";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { RENDERER_OPERATION } from "../../../config/ipc/renderer-operation";
import { desktop, reportClientFailure, reportRendererOperation } from "../../client/transport";
import { ThemeVisualSettings } from "./theme-visuals";
import { SettingsSection } from "../../components/settings-section";
import { SettingTiming } from "../../components/setting-timing";
import type { SettingsProps } from "../../client/settings-types";

type Props = Pick<SettingsProps, "appearance" | "text" | "changeBackground" | "change" | "busy">;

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

export function ThemeBackgroundSettings({ appearance, text, changeBackground, change, busy }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const [draft, setDraft] = useState<ArrayBuffer | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => () => {
    request.current += 1;
  }, []);
  useEffect(() => {
    if (draft === null) {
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
    setDraft(null);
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

  function saveImage(data: ArrayBuffer | null) {
    const { backgroundBrightness, backgroundBlur } = appearance.visuals;
    return changeBackground({ data, backgroundMode: appearance.backgroundMode, visuals: { backgroundBrightness, backgroundBlur } });
  }

  function cancel() {
    request.current += 1;
    setLoading(false);
    setDraft(null);
    reportRendererOperation(RENDERER_OPERATION.backgroundCancelled);
  }

  return (<SettingsSection category="theme" section="background" text={text}>
    <div className="settings-category-fields">
      <div className="field">
        <span className="contextual-help-anchor"><label htmlFor="themeBackground">{text({ id: "ui.theme.background.image" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.backgroundImage.timing} text={text} description={{ id: "ui.theme.background.image.help" }} /></span>
        <input ref={input} type="file" accept="image/*" hidden disabled={busy || loading} onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void load(file);
        }} />
        <div className="settings-paired-actions">
          <button id="themeBackground" className="quiet-button" type="button" disabled={busy || loading} onClick={() => input.current?.click()}>{text({ id: "ui.icon.pick_image" })}</button>
          <button className="quiet-button" type="button" disabled={busy || loading || appearance.backgroundImage === null} onClick={() => void saveImage(null)}>{text({ id: "ui.theme.background.remove" })}</button>
        </div>
      </div>
      <div className="field">
        <span className="contextual-help-anchor"><label htmlFor="themeBackgroundMode">{text({ id: "ui.theme.background.mode" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.backgroundMode.timing} text={text} description={{ id: "ui.theme.background.mode.help" }} /></span>
        <select id="themeBackgroundMode" value={appearance.backgroundMode} disabled={busy} onChange={(event) => {
          const backgroundMode = event.currentTarget.value;
          if (isBackgroundMode(backgroundMode)) change({ ...appearance, backgroundMode });
        }}>{BACKGROUND_MODES.map((mode) => <option key={mode} value={mode}>{text({ id: `ui.theme.background.mode.${mode}` })}</option>)}</select>
      </div>
      {preview && <img className="theme-background-preview" src={preview} alt={text({ id: "ui.theme.background.preview" })} />}
      <div className="settings-paired-actions">
        <button className="quiet-button" type="button" disabled={busy || loading || draft === null} onClick={() => {
          if (draft !== null) void saveImage(draft).then((saved) => {
            if (saved) setDraft(null);
          });
        }}>{text({ id: "ui.desktop.apply" })}</button>
        <button className="quiet-button" type="button" disabled={busy || (!loading && draft === null)} onClick={cancel}>{text({ id: "ui.cancel" })}</button>
      </div>
      <ThemeVisualSettings appearance={appearance} text={text} change={change} busy={busy} background />
    </div>
  </SettingsSection>);
}
