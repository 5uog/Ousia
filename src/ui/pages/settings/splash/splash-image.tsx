/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useRef, useState } from "react";
import { isThemeColor } from "../../../../config/settings/theme/theme-colors";
import { SPLASH_BACKGROUND_MODES, isSplashBackgroundMode } from "../../../../config/settings/splash/splash";
import { TooltipTarget } from "../../../components/overlays/contextual-help";
import { prepareBackgroundFile } from "../../../client/images/theme-background";
import type { BackgroundPreview } from "../../../client/images/theme-background";
import { desktop } from "../../../client/state/transport";
import { APPEARANCE_SETTINGS } from "../../../../config/settings/appearance/appearance-definition";
import { UI_TARGETS } from "../../../../config/ui/navigation/navigation";
import { SettingTiming } from "../../../components/settings/setting-timing";
import type { SettingsProps } from "../../../client/settings/settings-types";

type BackgroundProps = Pick<SettingsProps, "appearance" | "text" | "busy" | "change" | "changeSplashImage"> & {
  saved: BackgroundPreview | null
};

export function SplashBackgroundEditor({ appearance, text, busy, change, changeSplashImage, saved }: BackgroundProps) {
  const input = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const [loading, setLoading] = useState(false);
  const disabled = busy || loading;
  const pick = text({ id: "ui.icon.pick_image" });

  useEffect(() => () => {
    request.current += 1;
  }, []);

  async function load(file: File) {
    const current = ++request.current;
    setLoading(true);

    try {
      const result = await prepareBackgroundFile(file, false);
      if (!result.ok) {
        if (current === request.current) void desktop.reportClientFailure("error.splash.background.invalid").catch(() => {});
        return;
      }

      try {
        if (current === request.current) await changeSplashImage("splashBackgroundImage", result.value.data);
      } finally {
        URL.revokeObjectURL(result.value.url);
      }
    } catch {
      if (current === request.current) void desktop.reportClientFailure("error.splash.background.invalid").catch(() => {});
    } finally {
      if (current === request.current) setLoading(false);
    }
  }

  return (<div className="splash-background-group settings-category-fields">
    <div className="contextual-help-anchor">
      <span>{text({ id: "ui.splash.background.imageLabel" })}</span>
      <SettingTiming timing={APPEARANCE_SETTINGS.splashBackgroundImage.timing} text={text} description={{ id: "ui.splash.background.imageHelp" }} />
    </div>
    <div className="theme-background-editor">
      <div className="theme-background-preview-column">
        <div className="application-icon-crop-stage theme-background-stage">
          <input ref={input} type="file" accept="image/*" hidden disabled={disabled} onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";

            if (file) void load(file);
          }} />
          <TooltipTarget description={pick}><button id={UI_TARGETS.splashBackgroundImage} className="application-icon-crop-empty theme-background-picker" type="button" aria-label={pick} disabled={disabled} onClick={() => input.current?.click()}>{saved ? <img src={saved.url} alt={text({ id: "ui.theme.background.preview" })} /> : pick}</button></TooltipTarget>
        </div>
      </div>
      <div className="settings-category-fields">
        <div className="field">
          <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.splashBackgroundMode}>{text({ id: "ui.splash.background" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.splashBackgroundMode.timing} text={text} description={{ id: "ui.splash.background.help" }} /></span>
          <select id={UI_TARGETS.splashBackgroundMode} value={appearance.splashBackgroundMode} disabled={disabled} onChange={(event) => {
            const mode = event.currentTarget.value;

            if (isSplashBackgroundMode(mode)) change({ ...appearance, splashBackgroundMode: mode });
          }}>{SPLASH_BACKGROUND_MODES.map((mode) => <option key={mode} value={mode} disabled={mode === "image" && appearance.splashBackgroundImage === null}>{text({ id: `ui.splash.background.${mode}` })}</option>)}</select>
        </div>
        <SplashColorField key={appearance.splashBackgroundColor} appearance={appearance} text={text} change={change} busy={disabled} />
        <button className="quiet-button" type="button" disabled={disabled || appearance.splashBackgroundImage === null} onClick={() => void changeSplashImage("splashBackgroundImage", null)}>{text({ id: "ui.theme.background.remove" })}</button>
      </div>
    </div>
  </div>);
}

function SplashColorField({ appearance, text, change, busy }: Pick<SettingsProps, "appearance" | "text" | "change" | "busy">) {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const element = input.current;
    if (!element) return;

    const commit = () => {
      const color = element.value;
      element.value = appearance.splashBackgroundColor;
      if (!busy && color !== appearance.splashBackgroundColor && isThemeColor(color)) change({ ...appearance, splashBackgroundColor: color });
    };

    element.addEventListener("change", commit);
    return () => element.removeEventListener("change", commit);
  }, [appearance, change, busy]);

  return <label className="field"><span>{text({ id: "ui.splash.background.colorLabel" })}</span><input ref={input} type="color" defaultValue={appearance.splashBackgroundColor} disabled={busy} /></label>;
}
