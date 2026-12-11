/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SettingsSection } from "./settings-section";
import type { MaintenanceState } from "../../client/settings/maintenance";
import { memo, useEffect, useState } from "react";
import { buildInfoRows } from "../../../config/app/build-info";
import type { BuildInfo } from "../../../config/app/build-info";
import { desktop, reportClientFailure } from "../../client/state/transport";
import type { Message } from "../../../config/shared/messages/types";

type Props = {
  text: (message: Message) => string;
  busy: boolean;
  maintenance: MaintenanceState;
  debugOutline: boolean;
  debugGrid: boolean;
  toggleOutline: () => void;
  toggleGrid: () => void
};

export const DebugSettings = memo(function DebugSettings({ text, busy, maintenance, debugOutline, debugGrid, toggleOutline, toggleGrid }: Props) {
  const [info, setInfo] = useState<BuildInfo | null>(null);
  const [infoLoading, setInfoLoading] = useState(true);
  const disabled = busy;

  useEffect(() => {
    let active = true;
    void desktop.buildInfo().then((result) => {
      if (!active) return;

      if (result.ok) setInfo(result.value);
      setInfoLoading(false);
    }).catch((error) => {
      reportClientFailure(error);
      if (active) setInfoLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  return (<>
    <SettingsSection category="debug" section="interface" text={text}>
      <div className="debug-settings-options">
        <label className="setting-checkbox"><input type="checkbox" checked={debugOutline} disabled={disabled} onChange={toggleOutline} /><span>{text({ id: "ui.debug.outline" })}</span></label>
        <label className="setting-checkbox"><input type="checkbox" checked={debugGrid} disabled={disabled} onChange={toggleGrid} /><span>{text({ id: "ui.debug.grid" })}</span></label>
      </div>
    </SettingsSection>
    <SettingsSection category="debug" section="maintenance" text={text}>
      <button className="quiet-button" type="button" disabled={disabled} onClick={() => void maintenance.resetLocalData()}>{text({ id: "ui.debug.reset" })}</button>
    </SettingsSection>
    <SettingsSection category="debug" section="build" text={text}>
      <div className="debug-build-info-group" role="group" aria-label={text({ id: "ui.debug.info" })}>
        {info ? (<dl className="debug-build-info">
          {buildInfoRows(info, text).map(({ key, label, value }) => (<div key={key}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>))}
        </dl>) : infoLoading ? (<p>{text({ id: "ui.loading" })}</p>) : null}
        <button className="quiet-button" type="button" disabled={disabled || !info} onClick={() => void maintenance.copyInfo()}>{text({ id: "ui.debug.copy" })}</button>
      </div>
    </SettingsSection>
  </>);
});
