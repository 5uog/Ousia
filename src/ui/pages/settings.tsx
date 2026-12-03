/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { LANGUAGES, SPLASH_DURATION, THEMES } from "../../config/settings/appearance";
import type { Appearance } from "../../config/settings/appearance";
import { UI_TARGETS } from "../../config/ui/navigation";
import type { Message } from "../../config/shared/messages/types";
import type { ApplicationIconState, IconCommand } from "../../config/settings/application-icons";
import type { IconAsset } from "../client/application-icon";
import { ApplicationIcon } from "../components/application-icon";

type Props = {
  appearance: Readonly<Appearance>;
  icon: ApplicationIconState;
  iconPreview: IconAsset | null;
  changeIcon: (command: IconCommand) => Promise<Message | null>;
  text: (message: Message) => string;
  change: (value: Appearance) => void;
  busy: boolean;
  restart: () => void
};
export function Settings({ appearance, icon, iconPreview, changeIcon, text, change, busy, restart }: Props) {
  return (<section className="tab-panel application-panel" data-panel="settings">
    <div className="settings-form">
      <section className="settings-section">
        <div className="settings-section-title"><span>{String(1).padStart(2, "0")}</span><div><h3>{text({ id: "ui.appearance" })}</h3></div></div>
        <div className="field-grid">
          <label className="field"><span>{text({ id: "ui.language" })}</span>
            <select id={UI_TARGETS.language} value={appearance.language} disabled={busy} onChange={(event) => {
              const language = LANGUAGES.find((value) => value === event.target.value);
              if (language) change({ ...appearance, language });
            }}>
              {LANGUAGES.map((language) => (<option key={language} value={language}>{text({ id: `ui.language.${language}` })}</option>))}
            </select>
          </label>
          <label className="field"><span>{text({ id: "ui.theme" })}</span>
            <select id={UI_TARGETS.theme} value={appearance.theme} disabled={busy} onChange={(event) => {
              const theme = THEMES.find((value) => value === event.target.value);
              if (theme) change({ ...appearance, theme });
            }}>
              {THEMES.map((theme) => (<option key={theme} value={theme}>{text({ id: `ui.theme.${theme}` })}</option>))}
            </select>
          </label>
          <div className="field">
            <span id={UI_TARGETS.showTaskbarLabel}>{text({ id: "ui.show_taskbar" })}</span>
            <button id={UI_TARGETS.showTaskbar} className="setting-switch" type="button" role="switch" aria-checked={appearance.showTaskbar} aria-labelledby={UI_TARGETS.showTaskbarLabel} disabled={busy} onClick={() => change({ ...appearance, showTaskbar: !appearance.showTaskbar })}>
              <span className="setting-switch-track" aria-hidden="true" />
              <span>{text({ id: appearance.showTaskbar ? "ui.enabled" : "ui.disabled" })}</span>
            </button>
          </div>
          <label className="field"><span>{text({ id: "ui.show_splash" })}</span>
            <span className="setting-checkbox"><input id={UI_TARGETS.showSplash} type="checkbox" checked={appearance.showSplash} disabled={busy} onChange={(event) => change({ ...appearance, showSplash: event.currentTarget.checked })} /><span>{text({ id: appearance.showSplash ? "ui.enabled" : "ui.disabled" })}</span></span>
          </label>
          <label className="field"><span>{text({ id: "ui.splash_minimum_seconds" })}</span>
            <input key={appearance.splashMinimumSeconds} id={UI_TARGETS.splashMinimumSeconds} type="number" min={SPLASH_DURATION.minimum} max={SPLASH_DURATION.maximum} step={SPLASH_DURATION.step} defaultValue={appearance.splashMinimumSeconds} disabled={busy || !appearance.showSplash} onBlur={(event) => {
              const entered = event.currentTarget.valueAsNumber;
              const seconds = Number.isFinite(entered) ? Math.min(SPLASH_DURATION.maximum, Math.max(SPLASH_DURATION.minimum, Math.round(entered))) : appearance.splashMinimumSeconds;
              event.currentTarget.value = String(appearance.splashMinimumSeconds);
              if (seconds !== appearance.splashMinimumSeconds) change({ ...appearance, splashMinimumSeconds: seconds });
            }} onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }} />
          </label>
        </div>
        <ApplicationIcon icon={icon} preview={iconPreview} text={text} change={changeIcon} busy={busy} />
      </section>
      <section className="settings-section">
        <div className="settings-section-title"><span>{String(2).padStart(2, "0")}</span><div><h3>{text({ id: "ui.debug" })}</h3></div></div>
        <div className="settings-actions"><button id={UI_TARGETS.restart} className="quiet-button" type="button" disabled={busy} onClick={restart}>{text({ id: "ui.restart" })}</button></div>
      </section>
    </div>
  </section>);
}
