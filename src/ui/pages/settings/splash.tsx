/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { splashCropTarget, SPLASH_BACKGROUND_MODES, isSplashBackgroundMode } from "../../../config/settings/splash";
import { RENDERER_OPERATION } from "../../../config/ipc/renderer-operation";
import { reportRendererOperation } from "../../client/transport";
import { useThemeBackground } from "../../client/theme-background";
import { useState } from "react";
import { isThemeColor } from "../../../config/settings/theme-colors";
import { isWindowSize } from "../../../config/settings/window-geometry";
import { normalizeSplashMinimumSeconds, SPLASH_DURATION } from "../../../config/settings/appearance";
import { UI_TARGETS } from "../../../config/ui/navigation";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { SettingTiming } from "../../components/setting-timing";
import { DedicatedSplashEditor } from "./splash-dedicated";
import { SplashImageField } from "./splash-image";
import { SettingsSection } from "../../components/settings-section";
import type { SettingsProps } from "../../client/settings-types";

export function SplashSettings({ appearance, icon, iconPreview, text, change, busy, changeSplashImage }: Pick<SettingsProps, "appearance" | "icon" | "iconPreview" | "text" | "change" | "busy" | "changeSplashImage">) {
  const target = splashCropTarget(appearance.splashSize);
  const dedicated = useThemeBackground(appearance.splashImage, "splashImage", target);
  const background = useThemeBackground(appearance.splashBackgroundImage, "splashBackgroundImage");

  return (<>
    <SettingsSection category="splash" section="basic" text={text}>
      <div className="settings-paired-fields settings-aligned-fields">
        <div className="settings-unframed-column settings-unframed-column--two-rows">
          <div className="field">
            <span className="contextual-help-anchor"><span id={UI_TARGETS.showSplashLabel}>{text({ id: "ui.show_splash" })}</span><SettingTiming timing={APPEARANCE_SETTINGS.showSplash.timing} text={text} /></span>
            <button id={UI_TARGETS.showSplash} className="setting-switch" type="button" role="switch" aria-checked={appearance.showSplash} aria-labelledby={UI_TARGETS.showSplashLabel} disabled={busy} onClick={() => change({ ...appearance, showSplash: !appearance.showSplash })}>
              <span className="setting-switch-track" aria-hidden="true" />
              <span>{text({ id: appearance.showSplash ? "ui.enabled" : "ui.disabled" })}</span>
            </button>
          </div>
          <div className="field">
            <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.splashMinimumSeconds}>{text({ id: "ui.splash_minimum_seconds" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.splashMinimumSeconds.timing} text={text} description={{ id: "ui.help.splash_minimum" }} /></span>
            <input key={appearance.splashMinimumSeconds} id={UI_TARGETS.splashMinimumSeconds} type="number" min={SPLASH_DURATION.minimum} max={SPLASH_DURATION.maximum} step={SPLASH_DURATION.step} defaultValue={appearance.splashMinimumSeconds} disabled={busy || !appearance.showSplash} onBlur={(event) => {
              const entered = event.currentTarget.valueAsNumber;
              const seconds = normalizeSplashMinimumSeconds(entered, appearance.splashMinimumSeconds);
              event.currentTarget.value = String(appearance.splashMinimumSeconds);
              if (seconds !== appearance.splashMinimumSeconds) change({ ...appearance, splashMinimumSeconds: seconds });
            }} onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }} />
          </div>
        </div>
        <SplashSizeFields key={`${appearance.splashSize.width}-${appearance.splashSize.height}`} appearance={appearance} text={text} change={change} busy={busy} />
      </div>
    </SettingsSection>
    <SettingsSection category="splash" section="appearance" text={text}>
      <div className="settings-category-fields">
        <DedicatedSplashEditor saved={dedicated} appearance={appearance} icon={icon} iconPreview={iconPreview} text={text} busy={busy} change={change} changeSplashImage={changeSplashImage} target={target} />
        <div className="settings-category-fields">
          <div className="field">
            <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.splashBackgroundMode}>{text({ id: "ui.splash.background" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.splashBackgroundMode.timing} text={text} description={{ id: "ui.splash.background.help" }} /></span>
            <select id={UI_TARGETS.splashBackgroundMode} value={appearance.splashBackgroundMode} disabled={busy} onChange={(event) => {
              const mode = event.currentTarget.value;
              if (isSplashBackgroundMode(mode)) change({ ...appearance, splashBackgroundMode: mode });
            }}>{SPLASH_BACKGROUND_MODES.map((mode) => <option key={mode} value={mode} disabled={mode === "image" && appearance.splashBackgroundImage === null}>{text({ id: `ui.splash.background.${mode}` })}</option>)}</select>
          </div>
          <SplashColorField key={appearance.splashBackgroundColor} appearance={appearance} text={text} change={change} busy={busy} />
          <SplashImageField saved={background} field="splashBackgroundImage" appearance={appearance} text={text} busy={busy} changeSplashImage={changeSplashImage} />
        </div>
      </div>
    </SettingsSection>
  </>);
}

function SplashSizeFields({ appearance, text, change, busy }: Pick<SettingsProps, "appearance" | "text" | "change" | "busy">) {
  const [width, setWidth] = useState(String(appearance.splashSize.width));
  const [height, setHeight] = useState(String(appearance.splashSize.height));
  const size = { width: Number(width), height: Number(height) };
  const dirty = size.width !== appearance.splashSize.width || size.height !== appearance.splashSize.height;

  return (<form className="settings-framed-column" aria-labelledby={`${UI_TARGETS.splashSize}-label`} onSubmit={(event) => {
    event.preventDefault();

    if (!busy && dirty && isWindowSize(size)) change({ ...appearance, splashSize: size });
  }}>
    <label className="field"><span>{text({ id: "ui.splash.width" })}</span><input id={UI_TARGETS.splashSize} type="number" min={1} step={1} value={width} disabled={busy || !appearance.showSplash} onChange={(event) => setWidth(event.currentTarget.value)} /></label>
    <label className="field"><span>{text({ id: "ui.splash.height" })}</span><input type="number" min={1} step={1} value={height} disabled={busy || !appearance.showSplash} onChange={(event) => setHeight(event.currentTarget.value)} /></label>
    <div className="field">
      <span className="contextual-help-anchor"><span id={`${UI_TARGETS.splashSize}-label`}>{text({ id: "ui.splash.size" })}</span><SettingTiming timing={APPEARANCE_SETTINGS.splashSize.timing} text={text} description={{ id: "ui.splash.size.help" }} /></span>
      <div className="settings-paired-actions">
        <button className="quiet-button" type="submit" disabled={busy || !appearance.showSplash || !dirty || !isWindowSize(size)}>{text({ id: "ui.desktop.apply" })}</button>
        <button className="quiet-button" type="button" disabled={busy || !dirty} onClick={() => {
          setWidth(String(appearance.splashSize.width));
          setHeight(String(appearance.splashSize.height));
          reportRendererOperation(RENDERER_OPERATION.splashSizeCancelled);
        }}>{text({ id: "ui.cancel" })}</button>
      </div>
    </div>
  </form>);
}

function SplashColorField({ appearance, text, change, busy }: Pick<SettingsProps, "appearance" | "text" | "change" | "busy">) {
  const [color, setColor] = useState(appearance.splashBackgroundColor);
  const dirty = color !== appearance.splashBackgroundColor;

  return (<form className="field" onSubmit={(event) => {
    event.preventDefault();
    if (!busy && dirty && isThemeColor(color)) change({ ...appearance, splashBackgroundColor: color });
  }}>
    <label className="field"><span>{text({ id: "ui.splash.background.colorLabel" })}</span><input type="color" value={color} disabled={busy} onChange={(event) => setColor(event.currentTarget.value)} /></label>
    <div className="settings-paired-actions">
      <button className="quiet-button" type="submit" disabled={busy || !dirty}>{text({ id: "ui.desktop.apply" })}</button>
      <button className="quiet-button" type="button" disabled={busy || !dirty} onClick={() => {
        setColor(appearance.splashBackgroundColor);
        reportRendererOperation(RENDERER_OPERATION.splashColorCancelled);
      }}>{text({ id: "ui.cancel" })}</button>
    </div>
  </form>);
}
