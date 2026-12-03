/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { LANGUAGES, THEMES } from "../../config/settings/appearance";
import type { Appearance } from "../../config/settings/appearance";
import { UI_TARGETS } from "../../config/ui/navigation";
import type { Message } from "../../config/shared/messages/types";

type Props = {
  appearance: Readonly<Appearance>;
  version: string;
  text: (message: Message) => string;
  change: (value: Appearance) => void;
  busy: boolean;
  restart: () => void
};
export function Settings({ appearance, version, text, change, busy, restart }: Props) {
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
        </div>
      </section>
      <section className="settings-section">
        <div className="settings-section-title"><span>{String(2).padStart(2, "0")}</span><div><h3>{text({ id: "ui.application" })}</h3></div></div>
        <div className="field-grid">
          <label className="switch-row"><span>{text({ id: "ui.show_taskbar" })}</span>
            <input id={UI_TARGETS.showTaskbar} type="checkbox" role="switch" checked={appearance.showTaskbar} disabled={busy} onChange={(event) => change({ ...appearance, showTaskbar: event.currentTarget.checked })} />
          </label>
          <div className="field"><span>{text({ id: "ui.version" })}</span><span>{version}</span></div>
          <div className="field"><button id={UI_TARGETS.restart} className="quiet-button" type="button" disabled={busy} onClick={restart}>{text({ id: "ui.restart" })}</button></div>
        </div>
      </section>
    </div>
  </section>);
}
