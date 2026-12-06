/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { desktop, reportClientFailure } from "../../../client/state/transport";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { SettingsSection } from "../../../components/settings/settings-section";
import { ContextualHelp } from "../../../components/overlays/contextual-help";

export function UpdateSettings({ updates, busy, text }: Pick<SettingsProps, "updates" | "busy" | "text">) {
  return (<SettingsSection category="updates" section="check" text={text}>
    <div className="settings-paired-fields">
      <div className="field">
        <span className="contextual-help-anchor"><span>{text({ id: "ui.updates.check" })}</span><ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: updates.supported ? "ui.updates.check.help" : "ui.updates.unavailable" })} /></span>
        <button className="quiet-button" type="button" disabled={busy || !updates.supported || updates.status === "checking"} onClick={() => void desktop.checkUpdates().catch(reportClientFailure)}>{text({ id: "ui.updates.check.now" })}</button>
      </div>
      {updates.candidate && <div className="field">
        <span>{updates.candidate.version}</span>
        <button className="quiet-button" type="button" disabled={busy} onClick={() => void desktop.openUpdateRelease().catch(reportClientFailure)}>{text({ id: "ui.updates.release.open" })}</button>
      </div>}
    </div>
  </SettingsSection>);
}
