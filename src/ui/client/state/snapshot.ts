/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { shareAppearance } from "../../../config/settings/appearance/appearance";
import type { GlobalShortcutSnapshot } from "../../../config/settings/operation/global-shortcut";
import type { ShortcutSnapshot } from "../../../config/settings/operation/shortcuts";
import type { RegionalSnapshot } from "../../../config/settings/regional/preferences";
import type { Snapshot } from "../../../config/ipc/schemas/contract";
import { DESKTOP_SETTING_IDS, sameDesktopApplication } from "../../../config/settings/desktop/desktop";
import type { DesktopSettingsSnapshot } from "../../../config/settings/desktop/desktop";
import { sameDisplays } from "../../../config/settings/desktop/window-geometry";
import { shareUpdateSnapshot } from "../../../config/settings/updates/state";

function shareDesktopSettings(current: DesktopSettingsSnapshot, next: DesktopSettingsSnapshot): DesktopSettingsSnapshot {
  const shared = { ...next };
  let changed = false;
  for (const key of DESKTOP_SETTING_IDS) {
    const previous = current[key];
    const incoming = next[key];
    const record = previous.record.version === incoming.record.version && previous.record.revision === incoming.record.revision ? previous.record : incoming.record;
    const application = sameDesktopApplication(previous.application, incoming.application) ? previous.application : incoming.application;

    if (record === previous.record && application === previous.application) shared[key] = previous;
    else {
      changed = true;
      shared[key] = { record, application };
    }
  }
  return changed ? shared : current;
}

function shareShortcuts(current: ShortcutSnapshot, next: ShortcutSnapshot): ShortcutSnapshot {
  if (next.record.revision !== current.record.revision || next.record.version !== current.record.version) return next;

  return next.effectiveRevision === current.effectiveRevision ? current : { ...next, record: current.record, reserved: current.reserved };
}

function shareGlobalShortcut(current: GlobalShortcutSnapshot, next: GlobalShortcutSnapshot): GlobalShortcutSnapshot {
  const record = next.record.revision === current.record.revision && next.record.version === current.record.version ? current.record : next.record;
  const left = current.application;
  const right = next.application;
  const sameFailure = left.status !== "failed" || right.status === "failed" && left.error.id === right.error.id;
  const application = left.status === right.status && left.effective === right.effective && left.stored === right.stored && left.timing === right.timing && sameFailure ? left : right;

  return record === current.record && application === current.application ? current : { record, application };
}

function shareRegional(current: RegionalSnapshot, next: RegionalSnapshot): RegionalSnapshot {
  if (current.revision !== next.revision) return next;

  return current.effectiveRevision === next.effectiveRevision ? current : { ...next, records: current.records };
}

export function shareSnapshot(current: Snapshot, next: Snapshot): Snapshot {
  const shared = {
    ...next,

    badge: current.badge.version === next.badge.version && current.badge.revision === next.badge.revision ? current.badge : next.badge,
    notifications: current.notifications.version === next.notifications.version && current.notifications.revision === next.notifications.revision && current.notifications.supported === next.notifications.supported ? current.notifications : next.notifications,
    sound: current.sound.version === next.sound.version && current.sound.revision === next.sound.revision ? current.sound : next.sound,
    regional: shareRegional(current.regional, next.regional),
    search: current.search.revision === next.search.revision && current.search.version === next.search.version && current.search.effectiveRevision === next.search.effectiveRevision ? current.search : next.search,
    shortcuts: shareShortcuts(current.shortcuts, next.shortcuts),
    globalShortcut: shareGlobalShortcut(current.globalShortcut, next.globalShortcut),

    appearance: next.appearanceRevision === current.appearanceRevision ? current.appearance : shareAppearance(current.appearance, next.appearance),
    logs: next.logRevision === current.logRevision ? current.logs : next.logs,
    applicationIcon: next.applicationIcon.selection === current.applicationIcon.selection && next.applicationIcon.customRevision === current.applicationIcon.customRevision ? current.applicationIcon : next.applicationIcon,
    displays: sameDisplays(current.displays, next.displays) ? current.displays : next.displays,
    desktopSettings: shareDesktopSettings(current.desktopSettings, next.desktopSettings),
    updates: shareUpdateSnapshot(current.updates, next.updates)
  };

  return (Object.keys(shared) as (keyof Snapshot)[]).every((key) => shared[key] === current[key]) ? current : shared;
}
