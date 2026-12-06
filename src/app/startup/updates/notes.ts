/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SETTING_KEYS } from "../../../config/storage/paths";
import { compareProductVersions, isReleaseVersion, RELEASE_TAG_PREFIX } from "../../../config/settings/updates/release";
import type { InstalledReleaseNotes } from "../../../config/settings/updates/state";
import { ApplicationFailure } from "../../../config/shared/messages/failure";
import type { Settings } from "../../../storage/settings/values";

export function createReleaseNotes(settings: Pick<Settings, "read" | "write">, version: string, read: () => string) {
  function markSeen() {
    settings.write(SETTING_KEYS.updateNotesVersion, version);
  }

  function current(): InstalledReleaseNotes {
    if (!isReleaseVersion(version)) throw new ApplicationFailure({ id: "error.updates.notes" });

    const body = read();
    if (!body.startsWith(`# [${RELEASE_TAG_PREFIX}${version}] `)) throw new ApplicationFailure({ id: "error.updates.notes" });
    return { version, body };
  }

  function startup(enabled: boolean): InstalledReleaseNotes | null {
    const previous = settings.read(SETTING_KEYS.updateNotesVersion);
    if (enabled && isReleaseVersion(previous) && (compareProductVersions(version, previous) ?? 0) > 0) return current();

    if (previous !== version) markSeen();
    return null;
  }

  return { current, startup, markSeen };
}

export type ReleaseNotes = ReturnType<typeof createReleaseNotes>;
