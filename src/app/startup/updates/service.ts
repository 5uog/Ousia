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
import { UPDATE_BACKOFF_MS, UPDATE_INTERVAL_MS, UPDATE_PREFERENCES } from "../../../config/settings/updates/preferences";
import type { UpdatePreferenceChange } from "../../../config/settings/updates/preferences";
import type { Settings } from "../../../storage/settings/values";
import { listReleases, ReleaseRequestFailure } from "./github";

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
  let started = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let retryAt = 0;
  let attemptedAt: number | null = null;
  let announcedVersion: string | null = null;
  const lifetime = new AbortController();

  function change(next: Partial<UpdateSnapshot>) {
    state = { ...state, ...next };
    dependencies.changed();
  }

  function check(manual = true): Promise<void> {
    if (!state.supported || stopped) throw new ApplicationFailure({ id: "error.updates.unavailable" });
    if (pending) return pending;
    if (Date.now() < retryAt) {
      if (manual) dependencies.log({ id: "error.updates.rateLimited" }, "warning");
      return Promise.resolve();
    }

    clearTimeout(timer);
    attemptedAt = performance.now();

    change({ status: "checking", candidate: null, lastAttempt: Date.now() });
    pending = (async () => {
      try {
        const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(RELEASE_SOURCE.timeoutMs)]);
        const releases = await listReleases(dependencies.request, signal);
        if (stopped) return;

        const candidate = selectRelease(releases, dependencies.current, releaseChannel(dependencies.current), dependencies.platform, dependencies.arch);
        change({ status: candidate ? "available" : "upToDate", candidate, lastSuccess: Date.now() });
        retryAt = 0;
        if (manual || (candidate && candidate.version !== announcedVersion)) dependencies.log({ id: candidate ? "log.updates.available" : "log.updates.current" });
        announcedVersion = candidate?.version ?? null;
      } catch (error) {
        if (stopped) return;

        retryAt = Math.max(Date.now() + UPDATE_BACKOFF_MS, error instanceof ReleaseRequestFailure ? error.retryAt ?? 0 : 0);
        change({ status: "failed", candidate: null });
        dependencies.log({ id: "error.updates.check" }, "error", diagnosticOf(error));
      } finally {
        pending = null;
        schedule();
      }
    })();
    return pending;
  }

  async function openRelease() {
    if (!state.candidate || stopped) throw new ApplicationFailure({ id: "error.updates.unavailable" });

    await dependencies.openRelease(state.candidate.url);
    dependencies.log({ id: "log.updates.release.opened" });
  }

  function schedule() {
    clearTimeout(timer);
    if (!started || stopped || !state.supported || !state.preferences.value.automaticCheck || pending) return;

    const interval = UPDATE_INTERVAL_MS[state.preferences.value.interval];
    if (attemptedAt !== null && interval === null) return;

    const remaining = attemptedAt === null ? 0 : Math.max(0, (interval ?? 0) - (performance.now() - attemptedAt));
    const delay = Math.max(remaining, retryAt - Date.now());
    if (delay <= 0) void check(false);
    else timer = setTimeout(schedule, Math.min(delay, UPDATE_BACKOFF_MS));
  }

  function start() {
    started = true;
    schedule();
  }

  function setPreferences({ expectedRevision, value }: UpdatePreferenceChange) {
    if (stopped) throw new ApplicationFailure({ id: "error.updates.unavailable" });
    if (expectedRevision !== state.preferences.revision) throw new ApplicationFailure({ id: "error.settings.conflict" });
    const previous = state.preferences.value;
    if (value.automaticCheck === previous.automaticCheck && value.interval === previous.interval) return;

    const preferences = dependencies.settings.writeVersioned(UPDATE_PREFERENCES, expectedRevision, value);
    change({ preferences });
    if (value.automaticCheck !== previous.automaticCheck) dependencies.log({ id: value.automaticCheck ? "log.updates.automaticCheck.enabled" : "log.updates.automaticCheck.disabled" });
    if (value.interval !== previous.interval) dependencies.log({ id: `log.updates.interval.${value.interval}` });
    if (value.automaticCheck && !previous.automaticCheck) attemptedAt = null;
    schedule();
  }

  return { snapshot: () => state, start, resume: schedule, check, openRelease, setPreferences, dispose() { stopped = true; clearTimeout(timer); lifetime.abort(); } };
}

export type UpdateService = ReturnType<typeof createUpdateService>;
