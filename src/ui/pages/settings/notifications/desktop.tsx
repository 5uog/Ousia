/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { memo, useState } from "react";
import { DEFAULT_QUIET_HOURS, NOTIFICATION_FIELDS, NOTIFICATION_LOCATION, NOTIFICATION_PREFERENCES, NOTIFICATION_SWITCHES, NOTIFICATION_UNSUPPORTED_HELP } from "../../../../config/settings/notifications/desktop";
import { isQuietHours, sameQuietHours } from "../../../../config/settings/notifications/desktop";
import type { NotificationPreferences, QuietHours } from "../../../../config/settings/notifications/desktop";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { SettingsSection } from "../../../components/settings/settings-section";
import { SettingTiming } from "../../../components/settings/setting-timing";

type Props = Pick<SettingsProps, "notifications" | "changeNotifications" | "text" | "busy">;
type QuietProps = Pick<Props, "text" | "busy"> & {
  value: QuietHours | null;
  change: (value: QuietHours | null) => void
};

function QuietHoursField({ value, change, text, busy }: QuietProps) {
  const field = NOTIFICATION_FIELDS.quietHours;
  const [draft, setDraft] = useState(value ?? DEFAULT_QUIET_HOURS);
  const active = value !== null;
  const valid = isQuietHours(draft);
  const changed = !sameQuietHours(value, draft);

  return (<div className="field" id={field.target} tabIndex={-1} role="group" aria-label={text({ id: field.label })}>
    <span className="contextual-help-anchor"><span>{text({ id: field.label })}</span><SettingTiming timing={NOTIFICATION_PREFERENCES.timing} text={text} description={{ id: field.help }} /></span>
    <button type="button" role="switch" className="setting-switch" aria-checked={active} aria-label={text({ id: field.label })} disabled={busy || !active && !valid} onClick={() => change(active ? null : draft)}>
      <span className="setting-switch-track" aria-hidden="true" />
      <span>{text({ id: active ? "ui.enabled" : "ui.disabled" })}</span>
    </button>
    <div className="settings-paired-fields settings-aligned-fields">
      <label className="field"><span>{text({ id: "ui.notifications.quietHours.start" })}</span><input type="time" required aria-invalid={!valid} value={draft.start} disabled={busy} onChange={(event) => setDraft({ ...draft, start: event.currentTarget.value })} /></label>
      <label className="field"><span>{text({ id: "ui.notifications.quietHours.end" })}</span><input type="time" required aria-invalid={!valid} value={draft.end} disabled={busy} onChange={(event) => setDraft({ ...draft, end: event.currentTarget.value })} /></label>
    </div>
    <button className="quiet-button" type="button" disabled={busy || !active || !valid || !changed} onClick={() => change(draft)}>{text({ id: "ui.desktop.apply" })}</button>
  </div>);
}

export const DesktopNotificationSettings = memo(function DesktopNotificationSettings({ notifications, changeNotifications, text, busy }: Props) {
  const { value, revision, supported } = notifications;
  const change = (next: NotificationPreferences) => void changeNotifications({ expectedRevision: revision, value: next });

  return (<SettingsSection {...NOTIFICATION_LOCATION} text={text}>
    <div className="settings-category-fields">
      <div className="settings-paired-fields settings-aligned-fields">
        {NOTIFICATION_SWITCHES.map((key) => {
          const field = NOTIFICATION_FIELDS[key];
          const checked = value[key];

          return (<div className="field" key={key}>
            <span className="contextual-help-anchor"><label htmlFor={field.target}>{text({ id: field.label })}</label><SettingTiming timing={NOTIFICATION_PREFERENCES.timing} text={text} description={{ id: key === "enabled" && !supported ? NOTIFICATION_UNSUPPORTED_HELP : field.help }} /></span>
            <button id={field.target} type="button" role="switch" className="setting-switch" aria-checked={checked} aria-label={text({ id: field.label })} disabled={busy} onClick={() => change({ ...value, [key]: !checked })}>
              <span className="setting-switch-track" aria-hidden="true" />
              <span>{text({ id: checked ? "ui.enabled" : "ui.disabled" })}</span>
            </button>
          </div>);
        })}
      </div>
      <QuietHoursField key={value.quietHours === null ? "" : `${value.quietHours.start}-${value.quietHours.end}`} value={value.quietHours} change={(quietHours) => change({ ...value, quietHours })} text={text} busy={busy} />
    </div>
  </SettingsSection>);
});
