/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_UPDATE_PREFERENCES, UPDATE_PREFERENCES } from "./preferences";
import { INITIAL_SETTING_REVISION } from "../definition";
import type { StoredSetting } from "../definition";
import type { UpdatePreferences } from "./preferences";
import type { ReleaseCandidate } from "./release";

export type UpdateSnapshot = Readonly<{
  preferences: StoredSetting<UpdatePreferences>;
  supported: boolean;
  status: "idle" | "checking" | "upToDate" | "available" | "failed";
  candidate: ReleaseCandidate | null;
  lastAttempt: number | null;
  lastSuccess: number | null
}>;

export const INITIAL_UPDATE_SNAPSHOT: UpdateSnapshot = Object.freeze({ preferences: { version: UPDATE_PREFERENCES.version, revision: INITIAL_SETTING_REVISION, value: DEFAULT_UPDATE_PREFERENCES }, supported: false, status: "idle", candidate: null, lastAttempt: null, lastSuccess: null });
