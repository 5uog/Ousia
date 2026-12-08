/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { memo } from "react";
import { REGIONAL_CATEGORY, REGIONAL_FIELDS, REGIONAL_FIELD_IDS, REGIONAL_DEFINITIONS, REGIONAL_SECTIONS, regionalHelp, regionalLabel, regionalOptionLabel, regionalOptions, regionalTarget } from "../../../../config/settings/regional/preferences";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { SettingsSection } from "../../../components/settings/settings-section";
import { SettingTiming } from "../../../components/settings/setting-timing";

type Props = Pick<SettingsProps, "regional" | "changeRegional" | "text" | "busy">;

export const RegionalSettings = memo(function RegionalSettings({ regional, changeRegional, text, busy }: Props) {
  const { records } = regional;

  return (<>{REGIONAL_SECTIONS.map((section) => (<SettingsSection key={section} category={REGIONAL_CATEGORY} section={section} text={text}>
    <div className="settings-paired-fields settings-aligned-fields">
      {REGIONAL_FIELD_IDS.filter((field) => REGIONAL_FIELDS[field].section === section).map((field) => {
        const target = regionalTarget(field);
        const label = regionalLabel(field);
        const record = records[field];

        return (<div className="field" key={field}>
          <span className="contextual-help-anchor"><label htmlFor={target}>{text({ id: label })}</label><SettingTiming timing={REGIONAL_DEFINITIONS[field].timing} text={text} description={{ id: regionalHelp(field) }} /></span>
          <select id={target} value={record.value} disabled={busy} onChange={(event) => void changeRegional({ expectedRevision: record.revision, field, value: event.currentTarget.value })}>
            {regionalOptions(field, record.value).map((value) => {
              const option = regionalOptionLabel(field, value);
              return <option key={value} value={value}>{option === null ? value : text({ id: option })}</option>;
            })}
          </select>
        </div>);
      })}
    </div>
  </SettingsSection>))}</>);
});
