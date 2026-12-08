/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GLOBAL_SHORTCUT, GLOBAL_SHORTCUT_TARGET } from "../../../../config/settings/operation/global-shortcut";
import { hasShortcutConflict } from "../../../../config/settings/operation/shortcuts";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { ShortcutField } from "./shortcut-field";

type Props = Pick<SettingsProps, "globalShortcut" | "changeGlobalShortcut" | "shortcuts" | "text" | "busy">;

export function GlobalShortcutField({ globalShortcut, changeGlobalShortcut, shortcuts, text, busy }: Props) {
  const { record, application } = globalShortcut;
  const failure = application.status === "failed" ? application.error : undefined;

  return (<ShortcutField key={`${GLOBAL_SHORTCUT_TARGET}-${record.value}`} id={GLOBAL_SHORTCUT_TARGET} label={text({ id: "ui.shortcuts.global" })} value={record.value} defaultValue={GLOBAL_SHORTCUT.defaultValue} timing={GLOBAL_SHORTCUT.timing} help="ui.shortcuts.global.help" busy={busy} text={text} failure={failure} conflicts={(value) => hasShortcutConflict(shortcuts.record.value, value, shortcuts.reserved)} change={(value) => changeGlobalShortcut({ expectedRevision: record.revision, value })} />);
}
