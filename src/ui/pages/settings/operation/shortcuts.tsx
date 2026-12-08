/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { hasGlobalShortcutConflict } from "../../../../config/settings/operation/global-shortcut";
import { SHORTCUT_ACTIONS, SHORTCUT_ACTION_IDS } from "../../../../config/settings/operation/shortcut-actions";
import { SHORTCUTS, SHORTCUTS_TARGET, hasShortcutConflict, shortcutTarget } from "../../../../config/settings/operation/shortcuts";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { SettingsSection } from "../../../components/settings/settings-section";
import { GlobalShortcutField } from "./global-shortcut";
import { ShortcutField } from "./shortcut-field";

export function OperationSettings({ shortcuts, changeShortcut, globalShortcut, changeGlobalShortcut, text, busy }: Pick<SettingsProps, "shortcuts" | "changeShortcut" | "globalShortcut" | "changeGlobalShortcut" | "text" | "busy">) {
  const { record } = shortcuts;

  return (<SettingsSection {...SHORTCUTS.location} text={text}>
    <div id={SHORTCUTS_TARGET} tabIndex={-1} className="settings-paired-fields settings-aligned-fields">
      {SHORTCUT_ACTION_IDS.map((action) => (<ShortcutField key={`${action}-${record.value[action]}`} id={shortcutTarget(action)} label={text({ id: SHORTCUT_ACTIONS[action] })} value={record.value[action]} defaultValue={SHORTCUTS.defaultValue[action]} timing={SHORTCUTS.timing} help="ui.shortcuts.help" busy={busy} text={text} conflicts={(value) => hasShortcutConflict(record.value, value, shortcuts.reserved, action) || hasGlobalShortcutConflict(globalShortcut, value)} change={(value) => changeShortcut({ action, expectedRevision: record.revision, value })} />))}
      <GlobalShortcutField {...{ globalShortcut, changeGlobalShortcut, shortcuts, text, busy }} />
    </div>
  </SettingsSection>);
}
