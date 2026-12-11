/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { ReactNode } from "react";
import { SETTINGS_CATEGORIES } from "../../../config/ui/navigation/settings-categories";
import type { SettingsCategory, SettingsSectionId } from "../../../config/ui/navigation/settings-categories";
import type { Message } from "../../../config/shared/messages/types";

type SectionLocation = { [C in SettingsCategory]: {
  category: C;
  section: SettingsSectionId<C>
} }[SettingsCategory];

type Props = SectionLocation & {
  text: (message: Message) => string;
  title?: Message;
  titleAction?: ReactNode;
  children: ReactNode
};

export function SettingsSection({ category, section, text, title, titleAction, children }: Props) {
  const definition = SETTINGS_CATEGORIES.find(({ id }) => id === category)?.sections.find(({ id }) => id === section);
  if (!definition) return null;

  return (<section className="settings-section">
    <div className={titleAction ? "settings-section-title settings-section-title--with-action" : "settings-section-title"}>
      <h3>{text(title ?? { id: definition.label })}</h3>
      {titleAction}
    </div>
    {children}
  </section>);
}
