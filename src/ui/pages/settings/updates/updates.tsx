/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { desktop, reportClientFailure } from "../../../client/state/transport";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { SettingsSection } from "../../../components/settings/settings-section";
import { UPDATE_CHANNELS } from "../../../../config/settings/updates/release";
import { UPDATE_CHANNEL_LABELS, UPDATE_INTERVALS, UPDATE_INTERVAL_LABELS, UPDATE_LABELS, UPDATE_PREFERENCES, updateTarget } from "../../../../config/settings/updates/preferences";
import type { UpdatePreferences } from "../../../../config/settings/updates/preferences";
import { SettingTiming } from "../../../components/settings/setting-timing";
import { ContextualHelp } from "../../../components/overlays/contextual-help";

export function UpdateSettings({ updates, busy, text }: Pick<SettingsProps, "updates" | "busy" | "text">) {
  const { preferences } = updates;
  const change = (value: UpdatePreferences) => void desktop.setUpdatePreferences({ expectedRevision: preferences.revision, value }).catch(reportClientFailure);
  const automatic = preferences.value.automaticCheck;

  const transferring = updates.download.status === "downloading" || updates.download.status === "verifying";

  return (<><SettingsSection category="updates" section="check" text={text}>
    <div className="settings-paired-fields">
      <div className="field">
        <span className="contextual-help-anchor"><span id={`${updateTarget("automaticCheck")}-label`}>{text({ id: UPDATE_LABELS.automaticCheck })}</span><SettingTiming timing={UPDATE_PREFERENCES.timing} text={text} description={{ id: "ui.updates.automaticCheck.help" }} /></span>
        <button id={updateTarget("automaticCheck")} className="setting-switch" type="button" role="switch" aria-checked={automatic} aria-labelledby={`${updateTarget("automaticCheck")}-label`} disabled={busy} onClick={() => change({ ...preferences.value, automaticCheck: !automatic })}>
          <span className="setting-switch-track" aria-hidden="true" />
          <span>{text({ id: automatic ? "ui.enabled" : "ui.disabled" })}</span>
        </button>
      </div>
      <div className="field">
        <span className="contextual-help-anchor"><span>{text({ id: "ui.updates.check" })}</span><ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: updates.supported ? "ui.updates.check.help" : "ui.updates.unavailable" })} /></span>
        <button className="quiet-button" type="button" disabled={busy || !updates.supported || updates.status === "checking" || transferring} onClick={() => void desktop.checkUpdates().catch(reportClientFailure)}>{text({ id: "ui.updates.check.now" })}</button>
      </div>
      <div className="field">
        <span className="contextual-help-anchor"><label htmlFor={updateTarget("interval")}>{text({ id: UPDATE_LABELS.interval })}</label><SettingTiming timing={UPDATE_PREFERENCES.timing} text={text} description={{ id: "ui.updates.interval.help" }} /></span>
        <select id={updateTarget("interval")} value={preferences.value.interval} disabled={busy} onChange={(event) => {
          const interval = UPDATE_INTERVALS.find((value) => value === event.target.value);
          if (interval) change({ ...preferences.value, interval });
        }}>
          {UPDATE_INTERVALS.map((value) => <option key={value} value={value}>{text({ id: UPDATE_INTERVAL_LABELS[value] })}</option>)}
        </select>
      </div>
      <div className="field">
        <span className="contextual-help-anchor"><label htmlFor={updateTarget("channel")}>{text({ id: UPDATE_LABELS.channel })}</label><SettingTiming timing={UPDATE_PREFERENCES.timing} text={text} description={{ id: "ui.updates.channel.help" }} /></span>
        <select id={updateTarget("channel")} value={preferences.value.channel} disabled={busy} onChange={(event) => {
          const channel = UPDATE_CHANNELS.find((value) => value === event.target.value);
          if (channel) change({ ...preferences.value, channel });
        }}>
          {UPDATE_CHANNELS.map((value) => <option key={value} value={value}>{text({ id: UPDATE_CHANNEL_LABELS[value] })}</option>)}
        </select>
      </div>
      <div className="field" id={updateTarget("deferredVersion")} tabIndex={-1}>
        <span className="contextual-help-anchor"><span>{text({ id: UPDATE_LABELS.deferredVersion })}</span><SettingTiming timing={UPDATE_PREFERENCES.timing} text={text} description={{ id: "ui.updates.defer.help" }} /></span>
        {preferences.value.deferredVersion !== null ? <button className="quiet-button" type="button" disabled={busy} onClick={() => change({ ...preferences.value, deferredVersion: null })}>{text({ id: "ui.updates.defer.clear", params: { version: preferences.value.deferredVersion } })}</button> : <button className="quiet-button" type="button" disabled={busy || !updates.candidate} onClick={() => {
          if (updates.candidate) change({ ...preferences.value, deferredVersion: updates.candidate.version });
        }}>{text({ id: "ui.updates.defer.action" })}</button>}
      </div>
      {updates.candidate && <div className="field">
        <span>{updates.candidate.version}</span>
        <button className="quiet-button" type="button" disabled={busy} onClick={() => void desktop.openUpdateRelease().catch(reportClientFailure)}>{text({ id: "ui.updates.release.open" })}</button>
      </div>}
    </div>
  </SettingsSection>
  <SettingsSection category="updates" section="apply" text={text}>
    <div className="settings-paired-fields">
      <div className="field">
        <span className="contextual-help-anchor"><span id={`${updateTarget("automaticDownload")}-label`}>{text({ id: UPDATE_LABELS.automaticDownload })}</span><SettingTiming timing={UPDATE_PREFERENCES.timing} text={text} description={{ id: "ui.updates.automaticDownload.help" }} /></span>
        <button id={updateTarget("automaticDownload")} className="setting-switch" type="button" role="switch" aria-checked={preferences.value.automaticDownload} aria-labelledby={`${updateTarget("automaticDownload")}-label`} disabled={busy} onClick={() => change({ ...preferences.value, automaticDownload: !preferences.value.automaticDownload })}>
          <span className="setting-switch-track" aria-hidden="true" />
          <span>{text({ id: preferences.value.automaticDownload ? "ui.enabled" : "ui.disabled" })}</span>
        </button>
      </div>
      {updates.candidate?.assets.map((asset) => <div className="field" key={asset.name}>
        <span className="contextual-help-anchor"><span>{asset.name}</span><ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: asset.digest ? "ui.updates.download.help" : "ui.updates.download.noDigest" })} /></span>
        <button className="quiet-button" type="button" disabled={busy || transferring || updates.status === "checking" || asset.digest === null} onClick={() => void desktop.downloadUpdate(asset.name).catch(reportClientFailure)}>{text({ id: "ui.updates.download" })}</button>
      </div>)}
      {transferring && <div className="field">
        <label>{text({ id: "ui.updates.download.progress" })}<progress value={updates.download.received} max={updates.download.total} /></label>
        <button className="quiet-button" type="button" disabled={busy} onClick={() => void desktop.cancelUpdateDownload().catch(reportClientFailure)}>{text({ id: "ui.cancel" })}</button>
      </div>}
      {updates.download.status === "ready" && <div className="field">
        <span>{updates.download.name}</span>
        <button className="quiet-button" type="button" disabled={busy} onClick={() => void desktop.revealUpdateDownload().catch(reportClientFailure)}>{text({ id: "ui.updates.download.reveal" })}</button>
      </div>}
    </div>
  </SettingsSection>
  <SettingsSection category="updates" section="release" text={text}>
    <div className="settings-paired-fields">
      <div className="field">
        <span className="contextual-help-anchor"><span id={`${updateTarget("automaticNotes")}-label`}>{text({ id: UPDATE_LABELS.automaticNotes })}</span><SettingTiming timing={UPDATE_PREFERENCES.timing} text={text} description={{ id: "ui.updates.automaticNotes.help" }} /></span>
        <button id={updateTarget("automaticNotes")} className="setting-switch" type="button" role="switch" aria-checked={preferences.value.automaticNotes} aria-labelledby={`${updateTarget("automaticNotes")}-label`} disabled={busy} onClick={() => change({ ...preferences.value, automaticNotes: !preferences.value.automaticNotes })}>
          <span className="setting-switch-track" aria-hidden="true" />
          <span>{text({ id: preferences.value.automaticNotes ? "ui.enabled" : "ui.disabled" })}</span>
        </button>
      </div>
      <div className="field">
        <span>{text({ id: "ui.updates.notes.current" })}</span>
        <button className="quiet-button" type="button" disabled={busy || !updates.supported} onClick={() => void desktop.showReleaseNotes().catch(reportClientFailure)}>{text({ id: "ui.updates.notes.show" })}</button>
      </div>
    </div>
  </SettingsSection></>);
}
