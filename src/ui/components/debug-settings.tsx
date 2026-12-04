/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useState } from "react";
import { buildInfoRows } from "../../config/app/build-info";
import type { BuildInfo } from "../../config/app/build-info";
import { desktop, reportClientFailure } from "../client/transport";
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
  const [info, setInfo] = useState<BuildInfo | null>(null);
  const [infoLoading, setInfoLoading] = useState(true);
  const disabled = busy || working;

  useEffect(() => {
    let active = true;
    void desktop.buildInfo().then((result) => {
      if (!active) return;

      if (result.ok) setInfo(result.value);
      setInfoLoading(false);
    }).catch(() => {
      reportClientFailure();
      if (active) setInfoLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  async function copyInfo() {
    setWorking(true);

    try {
      await desktop.copyBuildInfo();
    } catch {
      reportClientFailure();
    } finally {
      setWorking(false);
    }
  }

  async function resetLocalData() {
    setWorking(true);

    let restarting = false;
    try {
      const result = await desktop.resetLocalData();
      restarting = result.ok && result.value;
    } catch {
      reportClientFailure();
    } finally {
      if (!restarting) setWorking(false);
    }
  }

  async function clearCache() {
    setWorking(true);

    try {
      await desktop.clearCache();
    } catch {
      reportClientFailure();
    } finally {
      setWorking(false);
    }
  }

  return (<section className="settings-section">
    <div className="settings-section-title"><h3>{text({ id: "ui.debug" })}</h3></div>
    <div className="debug-settings-body">
      <div className="debug-settings-actions">
        <button id={UI_TARGETS.restart} className="quiet-button" type="button" disabled={disabled} onClick={restart}>{text({ id: "ui.restart" })}</button>
        <button className="quiet-button" type="button" disabled={disabled} onClick={() => void resetLocalData()}>{text({ id: "ui.debug.reset" })}</button>
        <button className="quiet-button" type="button" disabled={disabled} onClick={() => void clearCache()}>{text({ id: "ui.debug.cache" })}</button>
      </div>
      <div className="debug-settings-options">
        <label className="setting-checkbox"><input type="checkbox" checked={debugOutline} disabled={disabled} onChange={toggleOutline} /><span>{text({ id: "ui.debug.outline" })}</span></label>
        <label className="setting-checkbox"><input type="checkbox" checked={debugGrid} disabled={disabled} onChange={toggleGrid} /><span>{text({ id: "ui.debug.grid" })}</span></label>
      </div>
      <div className="debug-build-info-group" role="group" aria-label={text({ id: "ui.debug.info" })}>
        {info ? (<dl className="debug-build-info">
          {buildInfoRows(info, text).map(({ key, label, value }) => (<div key={key}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>))}
        </dl>) : (<p>{text({ id: infoLoading ? "ui.loading" : "ui.debug.unavailable" })}</p>)}
        <button className="quiet-button" type="button" disabled={disabled || !info} onClick={() => void copyInfo()}>{text({ id: "ui.debug.copy" })}</button>
      </div>
    </div>
  </section>);
}
