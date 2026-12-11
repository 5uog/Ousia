/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { WINDOW_SIZE_INPUT } from "../../../../config/settings/desktop/window-geometry";

import { splashCropTarget } from "../../../../config/settings/splash/splash";
import { RENDERER_OPERATION } from "../../../../config/ipc/operations/renderer-operation";
import { reportRendererOperation } from "../../../client/state/transport";
import { useAppearanceImage } from "../../../client/images/appearance-image";
import { memo, useState } from "react";
import { isWindowSize } from "../../../../config/settings/desktop/window-geometry";
import { normalizeSplashMinimumSeconds, SPLASH_DURATION } from "../../../../config/settings/appearance/appearance";
import { UI_TARGETS } from "../../../../config/ui/navigation/navigation";
import { APPEARANCE_SETTINGS } from "../../../../config/settings/appearance/appearance-definition";
import { SettingTiming } from "../../../components/settings/setting-timing";
import { DedicatedSplashEditor } from "./splash-dedicated";
import { SplashBackgroundEditor } from "./splash-image";
import { SettingsSection } from "../../../components/settings/settings-section";
import type { SettingsProps } from "../../../client/settings/settings-types";

export const SplashSettings = memo(function SplashSettings({ appearance, icon, iconPreview, text, change, busy, changeSplashImage }: Pick<SettingsProps, "appearance" | "icon" | "iconPreview" | "text" | "change" | "busy" | "changeSplashImage">) {
  const target = splashCropTarget(appearance.splashSize);
  const dedicated = useAppearanceImage(appearance.splashImage, "splashImage", target);
  const background = useAppearanceImage(appearance.splashBackgroundImage, "splashBackgroundImage");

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
        <SplashBackgroundEditor saved={background} appearance={appearance} text={text} change={change} busy={busy} changeSplashImage={changeSplashImage} />
      </div>
    </SettingsSection>
  </>);
});

function SplashSizeFields({ appearance, text, change, busy }: Pick<SettingsProps, "appearance" | "text" | "change" | "busy">) {
  const [width, setWidth] = useState(String(appearance.splashSize.width));
  const [height, setHeight] = useState(String(appearance.splashSize.height));
  const size = { width: Number(width), height: Number(height) };
  const dirty = size.width !== appearance.splashSize.width || size.height !== appearance.splashSize.height;

  return (<form className="settings-framed-column" aria-labelledby={`${UI_TARGETS.splashSize}-label`} onSubmit={(event) => {
    event.preventDefault();

    if (!busy && dirty && isWindowSize(size)) change({ ...appearance, splashSize: size });
  }}>
    <label className="field"><span>{text({ id: "ui.splash.width" })}</span><input id={UI_TARGETS.splashSize} type="number" min={WINDOW_SIZE_INPUT.minimum} step={WINDOW_SIZE_INPUT.step} value={width} disabled={busy || !appearance.showSplash} onChange={(event) => setWidth(event.currentTarget.value)} /></label>
    <label className="field"><span>{text({ id: "ui.splash.height" })}</span><input type="number" min={WINDOW_SIZE_INPUT.minimum} step={WINDOW_SIZE_INPUT.step} value={height} disabled={busy || !appearance.showSplash} onChange={(event) => setHeight(event.currentTarget.value)} /></label>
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
