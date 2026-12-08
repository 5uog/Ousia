/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SHORTCUT_ACTION_IDS, SHORTCUT_COMMANDS } from "../../../config/settings/operation/shortcut-actions";
import { shortcutFromEvent } from "../../../config/settings/operation/shortcut-key";
import type { Shortcuts } from "../../../config/settings/operation/shortcuts";
import { SHORTCUT_INTERACTION } from "../../../config/ui/presentation/shortcuts";
import { UI_TARGETS, isPage } from "../../../config/ui/navigation/navigation";
import type { NavigationIntent } from "../../../config/ui/navigation/navigation";

function editing(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || target.closest(SHORTCUT_INTERACTION.editableSelector) !== null);
}

function focusSearch(): boolean {
  const search = document.getElementById(UI_TARGETS.globalSearch);
  if (!(search instanceof HTMLInputElement) || search.closest(SHORTCUT_INTERACTION.inertSelector) || search.matches(SHORTCUT_INTERACTION.disabledSelector)) return false;

  search.focus();
  return document.activeElement === search;
}

function submitCalculation(): boolean {
  const submit = document.getElementById(UI_TARGETS.projectionSubmit);
  if (!(submit instanceof HTMLButtonElement) || submit.matches(SHORTCUT_INTERACTION.disabledSelector) || submit.closest(SHORTCUT_INTERACTION.inertSelector)) return false;

  submit.click();
  return true;
}

export function dispatchShortcut(event: KeyboardEvent, assignments: Shortcuts, reserved: readonly string[], navigate: (intent: NavigationIntent) => void): void {
  if (event.defaultPrevented || event.repeat || editing(event.target) || document.querySelector(SHORTCUT_INTERACTION.modalSelector)) return;

  const key = shortcutFromEvent(event);
  if (key === null || reserved.includes(key)) return;

  const action = SHORTCUT_ACTION_IDS.find((id) => assignments[id] === key);
  if (!action) return;

  if (action === SHORTCUT_COMMANDS.focusSearch) {
    if (!focusSearch()) return;
  } else if (action === SHORTCUT_COMMANDS.submitCalculation) {
    if (!submitCalculation()) return;
  } else if (isPage(action)) navigate(action);
  else return;

  event.preventDefault();
}
