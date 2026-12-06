/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SPLASH_BACKGROUND_MODES, isSplashBackgroundMode, isSplashGifSpeed, SPLASH_GIF_REPETITION_MODES, SPLASH_GIF_COUNTS, isSplashGifRepetition } from "../../../config/settings/splash";
import { RENDERER_OPERATION } from "../../../config/ipc/renderer-operation";
import { reportRendererOperation } from "../../client/transport";
import { useThemeBackground } from "../../client/theme-background";
import { GIF_MIME } from "../../../config/settings/application-icon";
import { useState } from "react";
import { isThemeColor } from "../../../config/settings/theme-colors";
import { isWindowSize } from "../../../config/settings/window-geometry";
import { normalizeSplashMinimumSeconds, SPLASH_DURATION } from "../../../config/settings/appearance";
import { UI_TARGETS } from "../../../config/ui/navigation";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { SettingTiming } from "../../components/setting-timing";
import { SplashImageField } from "./splash-image";
import { SettingsSection } from "../../components/settings-section";
import type { SettingsProps } from "../../client/settings-types";

export function SplashSettings({ appearance, icon, iconPreview, text, change, busy, changeSplashImage }: Pick<SettingsProps, "appearance" | "icon" | "iconPreview" | "text" | "change" | "busy" | "changeSplashImage">) {
  const dedicated = useThemeBackground(appearance.splashImage, "splashImage");
  const background = useThemeBackground(appearance.splashBackgroundImage, "splashBackgroundImage");
  const canAnimateSplash = appearance.splashImage !== null ? dedicated?.source.mime === GIF_MIME && dedicated.source.metadata.frameCount > 1 : icon.selection === "custom" && (iconPreview?.animation?.metadata.frameCount ?? 0) > 1;
  const repetition = appearance.splashGifRepetition;
  const repetitionMode = typeof repetition === "number" ? repetition === SPLASH_GIF_COUNTS.once ? "once" : "count" : repetition;
  const splashAnimated = canAnimateSplash && appearance.playSplashGif;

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
        <SplashImageField saved={dedicated} appearance={appearance} text={text} busy={busy} changeSplashImage={changeSplashImage} />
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
    <SettingsSection category="splash" section="gif" text={text}>
      <div className="field">
        <span className="contextual-help-anchor"><span id={UI_TARGETS.playSplashGifLabel}>{text({ id: "ui.play_splash_gif" })}</span><SettingTiming timing={APPEARANCE_SETTINGS.playSplashGif.timing} text={text} description={{ id: "ui.help.splash_gif" }} /></span>
        <button id={UI_TARGETS.playSplashGif} className="setting-switch" type="button" role="switch" aria-checked={splashAnimated} aria-labelledby={UI_TARGETS.playSplashGifLabel} disabled={busy || !appearance.showSplash || !canAnimateSplash} onClick={() => change({ ...appearance, playSplashGif: !appearance.playSplashGif })}>
          <span className="setting-switch-track" aria-hidden="true" />
          <span>{text({ id: splashAnimated ? "ui.enabled" : "ui.disabled" })}</span>
        </button>
      </div>
      <div className="field">
        <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.splashGifSpeed}>{text({ id: "ui.splash.gifSpeed" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.splashGifSpeed.timing} text={text} description={{ id: "ui.splash.gifSpeed.help" }} /></span>
        <input id={UI_TARGETS.splashGifSpeed} key={appearance.splashGifSpeed} type="number" step="any" defaultValue={appearance.splashGifSpeed} disabled={busy || !appearance.showSplash || !splashAnimated} onBlur={(event) => {
          const speed = event.currentTarget.valueAsNumber;
          event.currentTarget.value = String(appearance.splashGifSpeed);
          if (isSplashGifSpeed(speed) && speed !== appearance.splashGifSpeed) change({ ...appearance, splashGifSpeed: speed });
        }} onKeyDown={(event) => {
          if (event.key === "Escape") event.currentTarget.value = String(appearance.splashGifSpeed);
          if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
        }} />
      </div>
      <div className="settings-category-fields">
        <div className="field">
          <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.splashGifRepetition}>{text({ id: "ui.splash.gifRepetition" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.splashGifRepetition.timing} text={text} description={{ id: "ui.splash.gifRepetition.help" }} /></span>
          <select id={UI_TARGETS.splashGifRepetition} value={repetitionMode} disabled={busy || !appearance.showSplash || !splashAnimated} onChange={(event) => {
            const mode = event.currentTarget.value;
            const next = mode === "once" ? SPLASH_GIF_COUNTS.once : mode === "count" ? SPLASH_GIF_COUNTS.customInitial : mode;
            if (isSplashGifRepetition(next)) change({ ...appearance, splashGifRepetition: next });
          }}>{SPLASH_GIF_REPETITION_MODES.map((mode) => <option key={mode} value={mode}>{text({ id: `ui.splash.gifRepetition.${mode}` })}</option>)}</select>
        </div>
        <label className="field">
          <span>{text({ id: "ui.splash.gifRepetition.countLabel" })}</span>
          <input key={String(repetition)} type="number" min={SPLASH_GIF_COUNTS.customInitial} step={1} defaultValue={typeof repetition === "number" ? repetition : ""} disabled={busy || !appearance.showSplash || !splashAnimated || repetitionMode !== "count"} onBlur={(event) => {
            const count = event.currentTarget.valueAsNumber;
            event.currentTarget.value = typeof repetition === "number" ? String(repetition) : "";
            if (isSplashGifRepetition(count) && count >= SPLASH_GIF_COUNTS.customInitial && count !== repetition) change({ ...appearance, splashGifRepetition: count });
          }} onKeyDown={(event) => {
            if (event.key === "Escape") event.currentTarget.value = typeof repetition === "number" ? String(repetition) : "";
            if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur();
          }} />
        </label>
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
