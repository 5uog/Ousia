/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { INITIAL_UPDATE_APPLY } from "./application";
import type { UpdateApplyState } from "./application";
import { DEFAULT_UPDATE_PREFERENCES, UPDATE_PREFERENCES } from "./preferences";
import { INITIAL_SETTING_REVISION } from "../definition";
import type { StoredSetting } from "../definition";
import type { UpdatePreferences } from "./preferences";
import type { ReleaseCandidate } from "./release";

export type DownloadState = Readonly<{
  status: "idle" | "downloading" | "verifying" | "ready" | "failed";
  name: string | null;
  received: number;
  total: number
}>;
export const INITIAL_DOWNLOAD_STATE: DownloadState = Object.freeze({ status: "idle", name: null, received: 0, total: 0 });

export type InstalledReleaseNotes = Readonly<{
  version: string;
  body: string
}>;

export type UpdateSnapshot = Readonly<{
  preferences: StoredSetting<UpdatePreferences>;
  supported: boolean;
  notes: InstalledReleaseNotes | null;
  download: DownloadState;
  application: UpdateApplyState;
  status: "idle" | "checking" | "upToDate" | "available" | "failed";
  candidate: ReleaseCandidate | null;
  lastAttempt: number | null;
  lastSuccess: number | null
}>;

export const INITIAL_UPDATE_SNAPSHOT: UpdateSnapshot = Object.freeze({
  notes: null,
  download: INITIAL_DOWNLOAD_STATE,
  application: INITIAL_UPDATE_APPLY,
  preferences: { version: UPDATE_PREFERENCES.version, revision: INITIAL_SETTING_REVISION, value: DEFAULT_UPDATE_PREFERENCES },
  supported: false,
  status: "idle",
  candidate: null,
  lastAttempt: null,
  lastSuccess: null
});
