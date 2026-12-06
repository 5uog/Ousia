/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SETTINGS_CATEGORIES, isSettingsCategory } from "../../../config/ui/navigation/settings-categories";
import type { SettingsCategory } from "../../../config/ui/navigation/settings-categories";
import type { Message } from "../../../config/shared/messages/types";

type Props = {
  category: SettingsCategory;
  text: (message: Message) => string;
  select: (category: SettingsCategory) => void
};

export function SettingsCategorySelect({ category, text, select }: Props) {
  return (<select className="settings-category-select" aria-label={text({ id: "ui.settings.category.select" })} value={category} onChange={(event) => {
    const value = event.currentTarget.value;
    if (isSettingsCategory(value)) select(value);
  }}>
    {SETTINGS_CATEGORIES.map(({ id, label }) => (<option key={id} value={id}>{text({ id: label })}</option>))}
  </select>);
}
