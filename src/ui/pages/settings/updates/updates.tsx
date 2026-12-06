/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { desktop, reportClientFailure } from "../../../client/state/transport";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { SettingsSection } from "../../../components/settings/settings-section";
import { UPDATE_CHANNELS } from "../../../../config/settings/updates/release";
import { UPDATE_APPLY_TIMINGS, UPDATE_APPLY_TIMING_LABELS, UPDATE_CHANNEL_LABELS, UPDATE_INTERVALS, UPDATE_INTERVAL_LABELS, updateTarget } from "../../../../config/settings/updates/preferences";
import type { UpdatePreferences } from "../../../../config/settings/updates/preferences";
import { UpdateSelect, UpdateSettingLabel, UpdateSwitch } from "./controls";
import { ContextualHelp } from "../../../components/overlays/contextual-help";

export function UpdateSettings({ updates, busy, text }: Pick<SettingsProps, "updates" | "busy" | "text">) {
  const { preferences } = updates;
  const change = (value: UpdatePreferences) => void desktop.setUpdatePreferences({ expectedRevision: preferences.revision, value }).catch(reportClientFailure);
  const reserved = updates.application.phase !== "idle";
  const control = { value: preferences.value, change, text, busy: busy || updates.application.phase === "applying" };

  const candidateVersion = updates.candidate?.version ?? null;
  const deferredVersion = preferences.value.deferredVersion;

  const transferring = updates.download.status === "downloading" || updates.download.status === "verifying";
  const progress = updates.download.total > 0 ? Math.min(100, Math.max(0, Math.floor(updates.download.received / updates.download.total * 100))) : 0;
  const progressLabel = text({ id: updates.download.status === "verifying" ? "ui.updates.download.verifying" : "ui.updates.download.progress" });
  const downloadedAsset = updates.candidate?.assets.find((asset) => asset.name === updates.download.name);
  const applicationHelp = updates.application.capability === "manual" ? downloadedAsset?.signature ? "ui.updates.manual.help" : "ui.updates.manual.noSignature" : "ui.updates.apply.help";

  return (<><SettingsSection category="updates" section="check" text={text}>
    <div className="settings-paired-fields">
      <UpdateSwitch {...control} setting="automaticCheck" />
      <div className="field">
        <span className="contextual-help-anchor"><span>{text({ id: "ui.updates.check" })}</span><ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: updates.supported ? "ui.updates.check.help" : "ui.updates.unavailable" })} /></span>
        <button className="quiet-button" type="button" disabled={busy || reserved || !updates.supported || updates.status === "checking" || transferring} onClick={() => void desktop.checkUpdates().catch(reportClientFailure)}>{text({ id: "ui.updates.check.now" })}</button>
      </div>
      <UpdateSelect {...control} busy={control.busy || !preferences.value.automaticCheck} setting="interval" choices={UPDATE_INTERVALS} labels={UPDATE_INTERVAL_LABELS} />
      <UpdateSelect {...control} setting="channel" choices={UPDATE_CHANNELS} labels={UPDATE_CHANNEL_LABELS} />
      <div className="field" id={updateTarget("deferredVersion")} tabIndex={-1}>
        <UpdateSettingLabel setting="deferredVersion" text={text} />
        {candidateVersion !== null && candidateVersion !== deferredVersion && <button className="quiet-button" type="button" disabled={control.busy} onClick={() => change({ ...preferences.value, deferredVersion: candidateVersion })}>{text({
          id: "ui.updates.defer.action",
          params: { version: candidateVersion }
        })}</button>}
        {deferredVersion !== null && <button className="quiet-button" type="button" disabled={control.busy} onClick={() => change({ ...preferences.value, deferredVersion: null })}>{text({
          id: "ui.updates.defer.clear",
          params: { version: deferredVersion }
        })}</button>}
        {candidateVersion === null && deferredVersion === null && <button className="quiet-button" type="button" disabled>{text({ id: "ui.updates.defer.unavailable" })}</button>}
      </div>
      {updates.candidate && <div className="field">
        <span>{updates.candidate.version}</span>
        <button className="quiet-button" type="button" disabled={busy} onClick={() => void desktop.openUpdateRelease().catch(reportClientFailure)}>{text({ id: "ui.updates.release.open" })}</button>
      </div>}
    </div>
  </SettingsSection>
  <SettingsSection category="updates" section="apply" text={text}>
    <div className="settings-paired-fields">
      <UpdateSwitch {...control} setting="automaticDownload" />
      <UpdateSelect {...control} setting="applyTiming" choices={UPDATE_APPLY_TIMINGS} labels={UPDATE_APPLY_TIMING_LABELS} />
      <UpdateSwitch {...control} setting="backupBeforeUpdate" />
      {updates.candidate?.assets.map((asset) => <div className="field" key={asset.name}>
        <span className="contextual-help-anchor"><span>{asset.name}</span><ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: asset.digest ? "ui.updates.download.help" : "ui.updates.download.noDigest" })} /></span>
        <button className="quiet-button" type="button" disabled={busy || reserved || transferring || updates.status === "checking" || asset.digest === null} onClick={() => void desktop.downloadUpdate(asset.name).catch(reportClientFailure)}>{text({ id: "ui.updates.download" })}</button>
      </div>)}
      {transferring && <div className="field update-transfer">
        <label className="update-transfer-label" htmlFor="update-download-progress"><span>{progressLabel}</span><span className="update-transfer-percent">{text({
          id: "ui.interface.percent",
          params: { value: progress }
        })}</span></label>
        <progress className="update-transfer-progress" id="update-download-progress" value={progress} max={100} />
        <button className="quiet-button" type="button" disabled={busy} onClick={() => void desktop.cancelUpdateDownload().catch(reportClientFailure)}>{text({ id: "ui.cancel" })}</button>
      </div>}
      {updates.download.status === "ready" && <div className="field">
        <span>{updates.download.name}</span>
        <button className="quiet-button" type="button" disabled={busy || updates.status === "checking" || !updates.candidate} onClick={() => void desktop.revealUpdateDownload().catch(reportClientFailure)}>{text({ id: "ui.updates.download.reveal" })}</button>
      </div>}
      {updates.download.status === "ready" && updates.candidate && <div className="field">
        <span className="contextual-help-anchor"><span>{text({ id: updates.application.phase === "reserved" ? "ui.updates.apply.reserved" : updates.application.capability === "manual" ? "ui.updates.manual" : "ui.updates.apply" })}</span><ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: applicationHelp })} /></span>
        {updates.application.phase === "reserved" ? <button className="quiet-button" type="button" disabled={busy} onClick={() => void desktop.cancelUpdateApplication().catch(reportClientFailure)}>{text({ id: "ui.updates.apply.cancel" })}</button> : <button className="quiet-button" type="button" disabled={busy || reserved || updates.status === "checking" || !updates.download.name || updates.application.capability === "none"} onClick={() => {
          if (updates.candidate && updates.download.name) void desktop.applyUpdate({ version: updates.candidate.version, name: updates.download.name, revision: preferences.revision }).catch(reportClientFailure);
        }}>{text({ id: updates.application.capability === "manual" ? "ui.updates.manual" : preferences.value.applyTiming === "restart" ? "ui.updates.apply.reserve" : "ui.updates.apply" })}</button>}
      </div>}
      <div className="field">
        <span className="contextual-help-anchor"><span>{text({ id: "ui.updates.restore" })}</span><ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: "ui.updates.restore.help" })} /></span>
        <button className="quiet-button" type="button" disabled={busy || reserved} onClick={() => void desktop.restoreUpdateBackup().catch(reportClientFailure)}>{text({ id: "ui.updates.restore" })}</button>
      </div>
    </div>
  </SettingsSection>
  <SettingsSection category="updates" section="release" text={text}>
    <div className="settings-paired-fields">
      <UpdateSwitch {...control} setting="automaticNotes" />
      <div className="field">
        <span>{text({ id: "ui.updates.notes.current" })}</span>
        <button className="quiet-button" type="button" disabled={busy || !updates.supported} onClick={() => void desktop.showReleaseNotes().catch(reportClientFailure)}>{text({ id: "ui.updates.notes.show" })}</button>
      </div>
    </div>
  </SettingsSection></>);
}
