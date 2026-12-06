/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { INITIAL_DOWNLOAD_STATE, INITIAL_UPDATE_SNAPSHOT } from "../../../config/settings/updates/state";
import type { UpdateSnapshot } from "../../../config/settings/updates/state";
import { RELEASE_SOURCE, selectRelease } from "../../../config/settings/updates/release";
import { ApplicationFailure, diagnosticOf } from "../../../config/shared/messages/failure";
import type { ErrorId, LogId, Message } from "../../../config/shared/messages/types";
import type { Level } from "../../../config/event-stream/logging";
import { UPDATE_BACKOFF_MS, UPDATE_INTERVAL_MS, UPDATE_PREFERENCES } from "../../../config/settings/updates/preferences";
import type { UpdatePreferenceChange } from "../../../config/settings/updates/preferences";
import type { Settings } from "../../../storage/entry";
import type { ReleaseAsset } from "../../../config/settings/updates/release";
import { downloadAsset, verifyDownloadedAsset } from "./download";
import type { ReleaseNotes } from "./notes";
import { listReleases, ReleaseRequestFailure } from "./github";

type Dependencies = {
  current: string;
  platform: string;
  arch: string;
  supported: boolean;
  notes: ReleaseNotes;
  settings: Pick<Settings, "readVersioned" | "writeVersioned">;
  request: typeof fetch;
  openRelease: (url: string) => Promise<void>;
  downloadRoot: () => string;
  backup: () => string;
  revealDownload: (path: string) => void;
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
  let attemptedWallTime: number | null = null;
  let announcedVersion: string | null = null;
  let generation = 0;
  const lifetime = new AbortController();
  let downloading: Promise<void> | null = null;
  let transfer: AbortController | null = null;
  let downloaded: {
    asset: ReleaseAsset;
    path: string;
    version: string
  } | null = null;
  let automaticAttempt: string | null = null;

  function change(next: Partial<UpdateSnapshot>) {
    state = { ...state, ...next };
    dependencies.changed();
  }

  function check(manual = true): Promise<void> {
    if (!state.supported || stopped) throw new ApplicationFailure({ id: "error.updates.unavailable" });
    if (pending) return pending;
    if (downloading) return downloading;
    if (performance.now() < retryAt) {
      if (manual) dependencies.log({ id: "error.updates.rateLimited" }, "warning");
      return Promise.resolve();
    }

    clearTimeout(timer);
    attemptedAt = performance.now();
    attemptedWallTime = Date.now();

    const requestedGeneration = generation;
    const requestedChannel = state.preferences.value.channel;
    change({ status: "checking", candidate: null, lastAttempt: Date.now() });
    pending = (async () => {
      try {
        const signal = AbortSignal.any([lifetime.signal, AbortSignal.timeout(RELEASE_SOURCE.timeoutMs)]);
        const releases = await listReleases(dependencies.request, signal);
        if (stopped || requestedGeneration !== generation) return;

        const candidate = selectRelease(releases, dependencies.current, requestedChannel, dependencies.platform, dependencies.arch);
        if (downloaded && (downloaded.version !== candidate?.version || !candidate.assets.some((asset) => asset.name === downloaded?.asset.name && asset.digest === downloaded.asset.digest && asset.size === downloaded.asset.size))) {
          downloaded = null;
          automaticAttempt = null;
          change({ download: INITIAL_DOWNLOAD_STATE });
        }
        change({ status: candidate ? "available" : "upToDate", candidate, lastSuccess: Date.now() });
        retryAt = 0;
        if (manual || (candidate && candidate.version !== announcedVersion && candidate.version !== state.preferences.value.deferredVersion)) dependencies.log({ id: candidate ? "log.updates.available" : "log.updates.current" });
        announcedVersion = candidate?.version ?? null;
        autoDownload();
      } catch (error) {
        if (stopped) return;

        retryAt = performance.now() + Math.max(UPDATE_BACKOFF_MS, error instanceof ReleaseRequestFailure && error.retryAt !== null ? error.retryAt - Date.now() : 0);
        if (requestedGeneration !== generation) return;

        change({ status: "failed", candidate: null, download: INITIAL_DOWNLOAD_STATE });
        downloaded = null;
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
    if (!started || stopped || !state.supported || !state.preferences.value.automaticCheck || pending || downloading) return;

    const interval = UPDATE_INTERVAL_MS[state.preferences.value.interval];
    if (attemptedAt !== null && interval === null) return;

    const elapsed = attemptedAt === null ? 0 : Math.max(performance.now() - attemptedAt, attemptedWallTime === null ? 0 : Date.now() - attemptedWallTime);
    const remaining = attemptedAt === null ? 0 : Math.max(0, (interval ?? 0) - elapsed);
    const delay = Math.max(remaining, retryAt - performance.now());
    if (delay <= 0) void check(false);
    else timer = setTimeout(schedule, Math.min(delay, UPDATE_BACKOFF_MS));
  }

  function start() {
    if (started || stopped) return;

    started = true;
    if (state.supported) {
      try {
        change({ notes: dependencies.notes.startup(state.preferences.value.automaticNotes) });
      } catch (error) {
        dependencies.log({ id: "error.updates.notes" }, "error", diagnosticOf(error));
      }
    }
    schedule();
  }

  function setPreferences({ expectedRevision, value }: UpdatePreferenceChange) {
    if (stopped) throw new ApplicationFailure({ id: "error.updates.unavailable" });
    if (expectedRevision !== state.preferences.revision) throw new ApplicationFailure({ id: "error.settings.conflict" });
    const previous = state.preferences.value;
    if (value.automaticCheck === previous.automaticCheck && value.interval === previous.interval && value.channel === previous.channel && value.deferredVersion === previous.deferredVersion && value.automaticDownload === previous.automaticDownload && value.automaticNotes === previous.automaticNotes && value.backupBeforeUpdate === previous.backupBeforeUpdate) return;
    if (value.deferredVersion !== previous.deferredVersion && value.deferredVersion !== null && value.deferredVersion !== state.candidate?.version) throw new ApplicationFailure({ id: "error.invalid.request" });

    const preferences = dependencies.settings.writeVersioned(UPDATE_PREFERENCES, expectedRevision, value);
    if (value.channel !== previous.channel) {
      generation += 1;
      if (transfer && !transfer.signal.aborted) {
        transfer.abort();
        dependencies.log({ id: "log.updates.download.cancelled" });
      }
      downloaded = null;
      automaticAttempt = null;
      attemptedAt = null;
      announcedVersion = null;
      change({ preferences, candidate: null, status: "idle", download: INITIAL_DOWNLOAD_STATE });
    } else change({ preferences });
    if (value.automaticCheck !== previous.automaticCheck) dependencies.log({ id: value.automaticCheck ? "log.updates.automaticCheck.enabled" : "log.updates.automaticCheck.disabled" });
    if (value.deferredVersion !== previous.deferredVersion) dependencies.log({ id: value.deferredVersion === null ? "log.updates.defer.cleared" : "log.updates.defer.saved" });
    if (value.channel !== previous.channel) dependencies.log({ id: `log.updates.channel.${value.channel}` });
    if (value.interval !== previous.interval) dependencies.log({ id: `log.updates.interval.${value.interval}` });
    if (value.automaticDownload !== previous.automaticDownload) {
      dependencies.log({ id: value.automaticDownload ? "log.updates.automaticDownload.enabled" : "log.updates.automaticDownload.disabled" });
      if (value.automaticDownload) {
        automaticAttempt = null;
        autoDownload();
      }
    }
    if (value.backupBeforeUpdate !== previous.backupBeforeUpdate) dependencies.log({ id: value.backupBeforeUpdate ? "log.updates.backup.enabled" : "log.updates.backup.disabled" });
    if (value.automaticNotes !== previous.automaticNotes) {
      dependencies.log({ id: value.automaticNotes ? "log.updates.automaticNotes.enabled" : "log.updates.automaticNotes.disabled" });
      if (!value.automaticNotes && state.notes) acknowledgeNotes(state.notes.version);
    }
    if (value.automaticCheck && !previous.automaticCheck) attemptedAt = null;
    schedule();
  }

  function download(name: string): Promise<void> {
    if (stopped || !state.candidate || state.status === "checking") throw new ApplicationFailure({ id: "error.updates.unavailable" });
    if (downloading) return downloading;
    const candidate = state.candidate;
    const asset = candidate.assets.find((entry) => entry.name === name);
    if (!asset || !asset.digest) throw new ApplicationFailure({ id: "error.updates.download.digest" });

    const requestedGeneration = generation;
    const controller = new AbortController();
    transfer = controller;
    downloaded = null;
    automaticAttempt = candidate.version;
    change({
      download: { status: "downloading", name, received: 0, total: asset.size }
    });
    downloading = (async () => {
      try {
        const path = await downloadAsset(dependencies.request, asset, dependencies.downloadRoot(), AbortSignal.any([lifetime.signal, controller.signal]), (received) => {
          if (!stopped && generation === requestedGeneration) change({
            download: { ...state.download, received }
          });
        }, () => {
          if (!stopped && generation === requestedGeneration) change({
            download: { ...state.download, status: "verifying" }
          });
        });
        if (stopped || requestedGeneration !== generation) return;

        downloaded = { path, asset, version: candidate.version };
        change({
          download: { status: "ready", name, received: asset.size, total: asset.size }
        });
        dependencies.log({ id: "log.updates.download.verified" });
      } catch (error) {
        if (stopped || requestedGeneration !== generation) return;
        if (controller.signal.aborted) {
          change({ download: INITIAL_DOWNLOAD_STATE });
          dependencies.log({ id: "log.updates.download.cancelled" });
        } else {
          change({
            download: { ...state.download, status: "failed" }
          });
          dependencies.log({ id: "error.updates.download" }, "error", diagnosticOf(error));
        }
      } finally {
        transfer = null;
        downloading = null;
        schedule();
      }
    })();
    return downloading;
  }

  function autoDownload() {
    if (stopped || !state.preferences.value.automaticDownload || !state.candidate || downloading || automaticAttempt === state.candidate.version || downloaded?.version === state.candidate.version) return;

    const asset = state.candidate.assets.find((entry) => entry.digest !== null);
    if (asset) void download(asset.name);
  }

  function cancelDownload() {
    if (!transfer || transfer.signal.aborted) return false;

    transfer.abort();
    return true;
  }

  function revealDownload() {
    if (!downloaded || stopped || state.candidate?.version !== downloaded.version) throw new ApplicationFailure({ id: "error.updates.unavailable" });

    verifyDownloadedAsset(downloaded.path, downloaded.asset);
    dependencies.revealDownload(downloaded.path);
    dependencies.log({ id: "log.updates.download.revealed" });
    return true;
  }

  function backupBeforeApply() {
    if (!state.preferences.value.backupBeforeUpdate) return;

    dependencies.backup();
    dependencies.log({ id: "log.updates.backup.created" });
  }

  function showNotes() {
    if (!state.supported || stopped) throw new ApplicationFailure({ id: "error.updates.unavailable" });

    change({ notes: dependencies.notes.current() });
  }

  function acknowledgeNotes(version: string) {
    if (stopped || state.notes?.version !== version) return false;

    dependencies.notes.markSeen();
    change({ notes: null });
    return true;
  }

  return {
    snapshot: () => state,
    start,
    resume: schedule,
    check,
    openRelease,
    setPreferences,
    download,
    cancelDownload,
    revealDownload,
    backupBeforeApply,
    showNotes,
    acknowledgeNotes,
    dispose() {
      stopped = true;
      clearTimeout(timer);
      lifetime.abort();
    }
  };
}

export type UpdateService = ReturnType<typeof createUpdateService>;
