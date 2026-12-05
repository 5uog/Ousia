/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useState } from "react";
import { desktop } from "../client/transport";
import { LANGUAGES, normalizeSplashMinimumSeconds, SPLASH_DURATION, THEMES } from "../../config/settings/appearance";
import type { Appearance } from "../../config/settings/appearance";
import type { SettingsCategory } from "../../config/ui/settings-categories";
import { UI_TARGETS } from "../../config/ui/navigation";
import type { Message } from "../../config/shared/messages/types";
import type { ApplicationIconState, IconCommand } from "../../config/settings/application-icon";
import type { IconAsset } from "../client/icons/preview";
import { ContextualHelp } from "../components/contextual-help";
import { ApplicationIcon } from "../components/icons/editor";
import { SettingsSection } from "../components/settings-section";
import { DebugSettings } from "../components/debug-settings";

type Props = {
  category: SettingsCategory;
  appearance: Readonly<Appearance>;
  icon: ApplicationIconState;
  iconPreview: IconAsset | null;
  changeIcon: (command: IconCommand) => Promise<Message | null>;
  text: (message: Message) => string;
  change: (value: Appearance) => void;
  busy: boolean;
  restart: () => void;
  debugOutline: boolean;
  debugGrid: boolean;
  toggleOutline: () => void;
  toggleGrid: () => void
};

function StorageSettings({ text, busy }: Pick<Props, "text" | "busy">) {
  const [root, setRoot] = useState<string | null>(null);
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState<Message | null>(null);

  useEffect(() => {
    let active = true;
    void desktop.storageRoot().then((result) => {
      if (!active) return;

      if (result.ok) setRoot(result.value);
      else setError(result.error);
    }).catch(() => {
      if (active) setError({ id: "error.request.failed" });
    });

    return () => {
      active = false;
    };
  }, []);

  async function relocate() {
    setChanging(true);
    setError(null);

    try {
      const result = await desktop.relocateStorage();
      if (result.ok) setRoot(result.value);
      else setError(result.error);
    } catch {
      setError({ id: "error.request.failed" });
    } finally {
      setChanging(false);
    }
  }

  return (<section className="settings-section">
    <div className="settings-section-title">
      <h3 className="contextual-help-anchor">{text({ id: "ui.storage.location" })}<ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: "ui.storage.preserve" })} /></h3>
    </div>
    <div className="field">
      <div className="field-action-row">
        <input type="text" readOnly aria-label={text({ id: "ui.storage.location" })} value={root ?? text({ id: "ui.loading" })} />
        <button id={UI_TARGETS.storage} className="quiet-button" type="button" disabled={busy || changing || root === null} onClick={() => void relocate()}>{text({ id: "ui.storage.relocate" })}</button>
      </div>
    </div>
    {error && (<p role="alert">{text(error)}</p>)}
  </section>);
}

export function Settings({ category, appearance, icon, iconPreview, changeIcon, text, change, busy, restart, debugOutline, debugGrid, toggleOutline, toggleGrid }: Props) {
  const canAnimateSplash = icon.selection === "custom" && (iconPreview?.animation?.metadata.frameCount ?? 0) > 1;
  const splashAnimated = canAnimateSplash && appearance.playSplashGif;

  if (category !== "general" && category !== "window" && category !== "theme" && category !== "application-icon") return (<section className="tab-panel application-panel" data-panel="settings">
    <div className="settings-section"><p role="status">{text({ id: "ui.settings.category.empty" })}</p></div>
  </section>);

  return (<section className="tab-panel application-panel" data-panel="settings">
    <div className="settings-form">
      {category === "window" && (<>
        <SettingsSection category="window" section="display" text={text}>
        <div className="field">
          <span id={UI_TARGETS.showTaskbarLabel}>{text({ id: "ui.show_taskbar" })}</span>
          <button id={UI_TARGETS.showTaskbar} className="setting-switch" type="button" role="switch" aria-checked={appearance.showTaskbar} aria-labelledby={UI_TARGETS.showTaskbarLabel} disabled={busy} onClick={() => change({ ...appearance, showTaskbar: !appearance.showTaskbar })}>
            <span className="setting-switch-track" aria-hidden="true" />
            <span>{text({ id: appearance.showTaskbar ? "ui.enabled" : "ui.disabled" })}</span>
          </button>
        </div>
        </SettingsSection>
      </>)}
      {category === "theme" && (<>
        <SettingsSection category="theme" section="management" text={text}>
        <label className="field">
          <span>{text({ id: "ui.theme" })}</span>
          <select id={UI_TARGETS.theme} value={appearance.theme} disabled={busy} onChange={(event) => {
            const theme = THEMES.find((value) => value === event.target.value);
            if (theme) change({ ...appearance, theme });
          }}>
            {THEMES.map((theme) => (<option key={theme} value={theme}>{text({ id: `ui.theme.${theme}` })}</option>))}
          </select>
        </label>
        </SettingsSection>
      </>)}
      {category === "application-icon" && (<ApplicationIcon icon={icon} preview={iconPreview} text={text} change={changeIcon} busy={busy} />)}
      {category === "general" && (<>
      <SettingsSection category="general" section="language" text={text}>
        <label className="field">
          <span>{text({ id: "ui.language" })}</span>
          <select id={UI_TARGETS.language} value={appearance.language} disabled={busy} onChange={(event) => {
            const language = LANGUAGES.find((value) => value === event.target.value);
            if (language) change({ ...appearance, language });
          }}>
            {LANGUAGES.map((language) => (<option key={language} value={language}>{text({ id: `ui.language.${language}` })}</option>))}
          </select>
        </label>
      </SettingsSection>
      <SettingsSection category="general" section="exit" text={text}>
        <button id={UI_TARGETS.restart} className="quiet-button" type="button" disabled={busy} onClick={restart}>{text({ id: "ui.restart" })}</button>
      </SettingsSection>
      <section className="settings-section">
        <div className="settings-section-title"><h3>{text({ id: "ui.appearance" })}</h3></div>
        <div className="appearance-fields">
          <div className="appearance-general">
          </div>
          <div className="splash-settings" role="group" aria-label={text({ id: "ui.splash_settings" })}>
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
            <div className="field">
              <span className="contextual-help-anchor"><span id={UI_TARGETS.playSplashGifLabel}>{text({ id: "ui.play_splash_gif" })}</span><ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: "ui.help.splash_gif" })} /></span>
              <button id={UI_TARGETS.playSplashGif} className="setting-switch" type="button" role="switch" aria-checked={splashAnimated} aria-labelledby={UI_TARGETS.playSplashGifLabel} disabled={busy || !appearance.showSplash || !canAnimateSplash} onClick={() => change({ ...appearance, playSplashGif: !appearance.playSplashGif })}>
                <span className="setting-switch-track" aria-hidden="true" />
                <span>{text({ id: splashAnimated ? "ui.enabled" : "ui.disabled" })}</span>
              </button>
            </div>
          </div>
        </div>
      </section>
      <StorageSettings text={text} busy={busy} />
      <DebugSettings text={text} busy={busy} debugOutline={debugOutline} debugGrid={debugGrid} toggleOutline={toggleOutline} toggleGrid={toggleGrid} />
      </>)}
    </div>
  </section>);
}
