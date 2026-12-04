/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useState } from "react";
import { desktop } from "../client/transport";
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
  const [working, setWorking] = useState(false);
  const [status, setStatus] = useState<Message | null>(null);
  const [failed, setFailed] = useState(false);
  const disabled = busy || working;

  async function clearCache() {
    setWorking(true);
    setStatus(null);
    setFailed(false);

    try {
      const result = await desktop.clearCache();
      setFailed(!result.ok);
      setStatus(result.ok ? { id: "ui.debug.cache.done" } : result.error);
    } catch {
      setFailed(true);
      setStatus({ id: "error.request.failed" });
    } finally {
      setWorking(false);
    }
  }

  return (<section className="settings-section">
    <div className="settings-section-title"><h3>{text({ id: "ui.debug" })}</h3></div>
    <div className="debug-settings-body">
      <div className="debug-settings-actions">
        <button id={UI_TARGETS.restart} className="quiet-button" type="button" disabled={disabled} onClick={restart}>{text({ id: "ui.restart" })}</button>
        <button className="quiet-button" type="button" disabled={disabled} onClick={() => void clearCache()}>{text({ id: "ui.debug.cache" })}</button>
      </div>
      <div className="debug-settings-options">
        <label className="setting-checkbox"><input type="checkbox" checked={debugOutline} disabled={disabled} onChange={toggleOutline} /><span>{text({ id: "ui.debug.outline" })}</span></label>
        <label className="setting-checkbox"><input type="checkbox" checked={debugGrid} disabled={disabled} onChange={toggleGrid} /><span>{text({ id: "ui.debug.grid" })}</span></label>
      </div>
      {status && (<p role={failed ? "alert" : "status"}>{text(status)}</p>)}
    </div>
  </section>);
}
