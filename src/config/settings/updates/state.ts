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
import { sameReleaseCandidate } from "./release";

export type DownloadState = Readonly<{
  status: "idle" | "downloading" | "verifying" | "ready" | "failed";
  name: string | null;
  received: number;
  total: number
}>;
export const DOWNLOAD_PERCENT = Object.freeze({ minimum: 0, maximum: 100 });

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

export function shareUpdateSnapshot(current: UpdateSnapshot, next: UpdateSnapshot): UpdateSnapshot {
  const preferences = next.preferences.version === current.preferences.version && next.preferences.revision === current.preferences.revision ? current.preferences : next.preferences;
  const notes = next.notes === current.notes || (next.notes !== null && current.notes !== null && next.notes.version === current.notes.version && next.notes.body === current.notes.body) ? current.notes : next.notes;
  const download = next.download.status === current.download.status && next.download.name === current.download.name && next.download.received === current.download.received && next.download.total === current.download.total ? current.download : next.download;
  const application = next.application.capability === current.application.capability && next.application.phase === current.application.phase ? current.application : next.application;
  const candidate = sameReleaseCandidate(next.candidate, current.candidate) ? current.candidate : next.candidate;

  if (preferences === current.preferences && notes === current.notes && download === current.download && application === current.application && candidate === current.candidate && next.supported === current.supported && next.status === current.status && next.lastAttempt === current.lastAttempt && next.lastSuccess === current.lastSuccess) return current;
  return { ...next, preferences, notes, download, application, candidate };
}
