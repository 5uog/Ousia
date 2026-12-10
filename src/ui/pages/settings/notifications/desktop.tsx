/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { memo } from "react";
import { NOTIFICATION_FIELDS, NOTIFICATION_LOCATION, NOTIFICATION_PREFERENCES, NOTIFICATION_SWITCHES, NOTIFICATION_UNSUPPORTED_HELP } from "../../../../config/settings/notifications/desktop";
import type { NotificationPreferences } from "../../../../config/settings/notifications/desktop";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { SettingsSection } from "../../../components/settings/settings-section";
import { SettingTiming } from "../../../components/settings/setting-timing";

type Props = Pick<SettingsProps, "notifications" | "changeNotifications" | "text" | "busy">;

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
    </div>
  </SettingsSection>);
});
