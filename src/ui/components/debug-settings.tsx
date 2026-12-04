/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { UI_TARGETS } from "../../config/ui/navigation";
import type { Message } from "../../config/shared/messages/types";

type Props = {
  text: (message: Message) => string;
  busy: boolean;
  restart: () => void;
  debugOutline: boolean;
  debugGrid: boolean;
  toggleOutline: () => void;
  toggleGrid: () => void
};

export function DebugSettings({ text, busy, restart, debugOutline, debugGrid, toggleOutline, toggleGrid }: Props) {
  return (<section className="settings-section">
    <div className="settings-section-title"><h3>{text({ id: "ui.debug" })}</h3></div>
    <div className="debug-settings-body">
      <div className="debug-settings-actions">
        <button id={UI_TARGETS.restart} className="quiet-button" type="button" disabled={busy} onClick={restart}>{text({ id: "ui.restart" })}</button>
      </div>
      <div className="debug-settings-options">
        <label className="setting-checkbox"><input type="checkbox" checked={debugOutline} disabled={busy} onChange={toggleOutline} /><span>{text({ id: "ui.debug.outline" })}</span></label>
        <label className="setting-checkbox"><input type="checkbox" checked={debugGrid} disabled={busy} onChange={toggleGrid} /><span>{text({ id: "ui.debug.grid" })}</span></label>
      </div>
    </div>
  </section>);
}
