/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { INITIAL_UPDATE_SNAPSHOT } from "../../../config/settings/updates/state";
import type { UpdateSnapshot } from "../../../config/settings/updates/state";
import { RELEASE_SOURCE, releaseChannel, selectRelease } from "../../../config/settings/updates/release";
import { ApplicationFailure, diagnosticOf } from "../../../config/shared/messages/failure";
import type { ErrorId, LogId, Message } from "../../../config/shared/messages/types";
import type { Level } from "../../../config/event-stream/logging";
import { UPDATE_PREFERENCES } from "../../../config/settings/updates/preferences";
import type { UpdatePreferenceChange } from "../../../config/settings/updates/preferences";
import type { Settings } from "../../../storage/settings/values";
import { listReleases } from "./github";

type Dependencies = {
  current: string;
  platform: string;
  arch: string;
  supported: boolean;
  settings: Pick<Settings, "readVersioned" | "writeVersioned">;
  request: typeof fetch;
  openRelease: (url: string) => Promise<void>;
  changed: () => void;
  log: (message: Message<LogId | ErrorId>, level?: Level, diagnostic?: string) => void
};

export function createUpdateService(dependencies: Dependencies) {
  let state: UpdateSnapshot = { ...INITIAL_UPDATE_SNAPSHOT, supported: dependencies.supported, preferences: dependencies.settings.readVersioned(UPDATE_PREFERENCES) };
  let pending: Promise<void> | null = null;
  let stopped = false;
  const lifetime = new AbortController();

  function change(next: Partial<UpdateSnapshot>) {
    state = { ...state, ...next };
    dependencies.changed();
  }

  function check(manual = true): Promise<void> {
    if (!state.supported || stopped) throw new ApplicationFailure({ id: "error.updates.unavailable" });
    if (pending) return pending;

    change({ status: "checking", candidate: null, lastAttempt: Date.now() });
    pending = (async () => {
      try {
        const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(RELEASE_SOURCE.timeoutMs)]);
        const releases = await listReleases(dependencies.request, signal);
        if (stopped) return;

        const candidate = selectRelease(releases, dependencies.current, releaseChannel(dependencies.current), dependencies.platform, dependencies.arch);
        change({ status: candidate ? "available" : "upToDate", candidate, lastSuccess: Date.now() });
        if (manual || candidate) dependencies.log({ id: candidate ? "log.updates.available" : "log.updates.current" });
      } catch (error) {
        if (stopped) return;

        change({ status: "failed", candidate: null });
        dependencies.log({ id: "error.updates.check" }, "error", diagnosticOf(error));
      } finally {
        pending = null;
      }
    })();
    return pending;
  }

  async function openRelease() {
    if (!state.candidate || stopped) throw new ApplicationFailure({ id: "error.updates.unavailable" });

    await dependencies.openRelease(state.candidate.url);
    dependencies.log({ id: "log.updates.release.opened" });
  }

  function start() {
    if (state.supported && !stopped && state.preferences.value.automaticCheck) void check(false);
  }

  function setPreferences({ expectedRevision, value }: UpdatePreferenceChange) {
    if (stopped) throw new ApplicationFailure({ id: "error.updates.unavailable" });
    if (expectedRevision !== state.preferences.revision) throw new ApplicationFailure({ id: "error.settings.conflict" });
    if (value.automaticCheck === state.preferences.value.automaticCheck) return;

    const preferences = dependencies.settings.writeVersioned(UPDATE_PREFERENCES, expectedRevision, value);
    change({ preferences });
    dependencies.log({ id: value.automaticCheck ? "log.updates.automaticCheck.enabled" : "log.updates.automaticCheck.disabled" });
    start();
  }

  return { snapshot: () => state, start, check, openRelease, setPreferences, dispose() { stopped = true; lifetime.abort(); } };
}

export type UpdateService = ReturnType<typeof createUpdateService>;
