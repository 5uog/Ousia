/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useRef, useState } from "react";
import { prepareBackgroundFile } from "../../client/theme-background";
import type { BackgroundPreview } from "../../client/theme-background";
import { desktop, reportRendererOperation } from "../../client/transport";
import { RENDERER_OPERATION } from "../../../config/ipc/renderer-operation";
import type { SplashImageField as SplashImageKey } from "../../../config/settings/splash";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { UI_TARGETS } from "../../../config/ui/navigation";
import { SettingTiming } from "../../components/setting-timing";
import type { SettingsProps } from "../../client/settings-types";

export function SplashImageField({ appearance, text, busy, changeSplashImage, saved, field = "splashImage" }: Pick<SettingsProps, "appearance" | "text" | "busy" | "changeSplashImage"> & {
  field?: SplashImageKey;
  saved: BackgroundPreview | null
}) {
  const background = field === "splashBackgroundImage";
  const input = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState<BackgroundPreview | null>(null);
  const disabled = busy || loading;
  const preview = draft ?? saved;

  useEffect(() => () => {
    request.current += 1;
  }, []);
  useEffect(() => () => {
    if (draft) URL.revokeObjectURL(draft.url);
  }, [draft]);

  async function load(file: File) {
    const current = ++request.current;
    setLoading(true);

    try {
      const result = await prepareBackgroundFile(file);
      if (current !== request.current) {
        if (result.ok) URL.revokeObjectURL(result.value.url);
        return;
      }
      if (result.ok) setDraft(result.value);
      else void desktop.reportClientFailure(background ? "error.splash.background.invalid" : "error.splash.image.invalid").catch(() => {});
    } catch {
      if (current === request.current) void desktop.reportClientFailure(background ? "error.splash.background.invalid" : "error.splash.image.invalid").catch(() => {});
    } finally {
      if (current === request.current) setLoading(false);
    }
  }

  async function apply(data: ArrayBuffer | null) {
    const current = request.current;
    if (await changeSplashImage(field, data) && current === request.current) setDraft(null);
  }

  function cancel() {
    request.current += 1;
    setLoading(false);
    setDraft(null);
    reportRendererOperation(background ? RENDERER_OPERATION.splashBackgroundCancelled : RENDERER_OPERATION.splashImageCancelled);
  }

  return (<div className="field">
    <span className="contextual-help-anchor"><span>{text({ id: background ? "ui.splash.background.imageLabel" : "ui.splash.image" })}</span><SettingTiming timing={APPEARANCE_SETTINGS[field].timing} text={text} description={{ id: background ? "ui.splash.background.imageHelp" : "ui.splash.image.help" }} /></span>
    <input ref={input} type="file" accept="image/*" hidden disabled={disabled} onChange={(event) => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = "";
      if (file) void load(file);
    }} />
    <div className="settings-paired-actions">
      <button id={UI_TARGETS[field]} className="quiet-button" type="button" disabled={disabled} onClick={() => input.current?.click()}>{text({ id: "ui.icon.pick_image" })}</button>
      <button className="quiet-button" type="button" disabled={disabled || appearance[field] === null} onClick={() => void apply(null)}>{text({ id: "ui.theme.background.remove" })}</button>
    </div>
    {preview && <div className="application-icon-crop-stage theme-background-stage theme-background-picker"><img src={preview.url} alt={text({ id: "ui.theme.background.preview" })} /></div>}
    <div className="settings-paired-actions">
      <button className="quiet-button" type="button" disabled={disabled || !draft} onClick={() => {
        if (draft) void apply(draft.data);
      }}>{text({ id: "ui.desktop.apply" })}</button>
      <button className="quiet-button" type="button" disabled={busy || (!loading && !draft)} onClick={cancel}>{text({ id: "ui.cancel" })}</button>
    </div>
  </div>);
}
