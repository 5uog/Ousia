/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { normalizeSplashMinimumSeconds, SPLASH_DURATION } from "../../../config/settings/appearance";
import { UI_TARGETS } from "../../../config/ui/navigation";
import { ContextualHelp } from "../../components/contextual-help";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { SettingTiming } from "../../components/setting-timing";
import { SettingsSection } from "../../components/settings-section";
import type { SettingsProps } from "../../client/settings-types";

export function SplashSettings({ appearance, icon, iconPreview, text, change, busy }: Pick<SettingsProps, "appearance" | "icon" | "iconPreview" | "text" | "change" | "busy">) {
  const canAnimateSplash = icon.selection === "custom" && (iconPreview?.animation?.metadata.frameCount ?? 0) > 1;
  const splashAnimated = canAnimateSplash && appearance.playSplashGif;

  return (<>
    <SettingsSection category="splash" section="basic" text={text}>
      <div className="settings-category-fields">
        <div className="field">
          <span id={UI_TARGETS.showSplashLabel}>{text({ id: "ui.show_splash" })}</span>
          <button id={UI_TARGETS.showSplash} className="setting-switch" type="button" role="switch" aria-checked={appearance.showSplash} aria-labelledby={UI_TARGETS.showSplashLabel} disabled={busy} onClick={() => change({ ...appearance, showSplash: !appearance.showSplash })}>
            <span className="setting-switch-track" aria-hidden="true" />
            <span>{text({ id: appearance.showSplash ? "ui.enabled" : "ui.disabled" })}</span>
          </button>
        </div>
        <div className="field">
          <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.splashMinimumSeconds}>{text({ id: "ui.splash_minimum_seconds" })}</label><ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: "ui.help.splash_minimum" })} /></span>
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
      <SettingTiming timing={APPEARANCE_SETTINGS.showSplash.timing} text={text} />
    </SettingsSection>
    <SettingsSection category="splash" section="gif" text={text}>
      <div className="field">
        <span className="contextual-help-anchor"><span id={UI_TARGETS.playSplashGifLabel}>{text({ id: "ui.play_splash_gif" })}</span><ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: "ui.help.splash_gif" })} /></span>
        <button id={UI_TARGETS.playSplashGif} className="setting-switch" type="button" role="switch" aria-checked={splashAnimated} aria-labelledby={UI_TARGETS.playSplashGifLabel} disabled={busy || !appearance.showSplash || !canAnimateSplash} onClick={() => change({ ...appearance, playSplashGif: !appearance.playSplashGif })}>
          <span className="setting-switch-track" aria-hidden="true" />
          <span>{text({ id: splashAnimated ? "ui.enabled" : "ui.disabled" })}</span>
        </button>
      </div>
      <SettingTiming timing={APPEARANCE_SETTINGS.playSplashGif.timing} text={text} />
    </SettingsSection>
  </>);
}
