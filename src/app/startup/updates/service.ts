/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { SoundKind } from "../../../config/settings/notifications/sound";
import { dirname } from "node:path";
import { INITIAL_UPDATE_APPLY } from "../../../config/settings/updates/application";
import type { InstallableUpdate, UpdateInstaller } from "./installation/installer";
import { INITIAL_DOWNLOAD_STATE, INITIAL_UPDATE_SNAPSHOT } from "../../../config/settings/updates/state";
import type { UpdateSnapshot } from "../../../config/settings/updates/state";
import { RELEASE_SOURCE, selectRelease } from "../../../config/settings/updates/release";
import { ApplicationFailure, diagnosticOf, failureDetailOf } from "../../../config/shared/messages/failure";
import type { ErrorId, LogId, Message } from "../../../config/shared/messages/types";
import type { Level } from "../../../config/event-stream/logging";
import { UPDATE_BACKOFF_MS, UPDATE_INTERVAL_MS, UPDATE_PREFERENCES, UPDATE_SETTING_IDS } from "../../../config/settings/updates/preferences";
import type { UpdatePreferenceChange } from "../../../config/settings/updates/preferences";
import type { Settings } from "../../../storage/entry";
import { pruneUpdateCache, removeLegacyDownloads } from "./acquisition/cache";
import { verifyDownloadedAsset } from "./acquisition/download";
import { acquireReleaseFiles } from "./acquisition/acquisition";
import type { ReleaseCandidate } from "../../../config/settings/updates/release";
import type { ReleaseNotes } from "./notes";
import { listReleases, ReleaseRequestFailure } from "./acquisition/github";
import { createUpdateReservation } from "./installation/reservation";

type Dependencies = {
  current: string;
  platform: string;
  arch: string;
  supported: boolean;
  notes: ReleaseNotes;
  settings: Pick<Settings, "readVersioned" | "writeVersioned" | "read" | "write">;
  request: typeof fetch;
  openRelease: (url: string) => Promise<void>;
  downloadRoot: () => string;
  legacyDownloadRoot?: () => string;
  backup: () => string;
  installer: UpdateInstaller;
  revealDownload: (directory: string) => void | Promise<void>;
  changed: () => void;
  sound?: (kind: SoundKind) => void;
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
  let downloaded: InstallableUpdate[] = [];
  const reservations = createUpdateReservation(dependencies);
  let cancelledVersion: string | null = null;
  let reservationAttempt: string | null = null;

  function change(next: Partial<UpdateSnapshot>) {
    state = { ...state, ...next };
    dependencies.changed();
  }

  function check(manual = true): Promise<void> {
    if (!state.supported || stopped) throw new ApplicationFailure({ id: "error.updates.unavailable" });
    if (reservations.isReserved()) return Promise.resolve();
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

        if (downloaded.some((update) => update.version !== candidate?.version)) downloaded = [];
        pruneUpdateCache(dependencies.downloadRoot(), dependencies.current, candidate?.version ?? null);
        if (!candidate) {
          downloaded = [];
          change({ download: INITIAL_DOWNLOAD_STATE, application: INITIAL_UPDATE_APPLY });
        }

        change({ status: candidate ? "available" : "upToDate", candidate, lastSuccess: Date.now() });
        retryAt = 0;

        const newlyAvailable = candidate && candidate.version !== announcedVersion && candidate.version !== state.preferences.value.deferredVersion;
        if (manual || newlyAvailable) dependencies.log({ id: candidate ? "log.updates.available" : "log.updates.current" });
        if (newlyAvailable) dependencies.sound?.("notification");
        announcedVersion = candidate?.version ?? null;

        if (candidate && (manual || cancelledVersion !== candidate.version)) {
          if (manual) {
            cancelledVersion = null;
            reservationAttempt = null;
          }
          await acquire(candidate);
        }
      } catch (error) {
        if (stopped || requestedGeneration !== generation) return;

        retryAt = performance.now() + Math.max(UPDATE_BACKOFF_MS, error instanceof ReleaseRequestFailure && error.retryAt !== null ? error.retryAt - Date.now() : 0);

        change({ status: "failed", candidate: null, download: INITIAL_DOWNLOAD_STATE, application: INITIAL_UPDATE_APPLY });
        downloaded = [];
        dependencies.log({ id: "error.updates.check" }, "error", diagnosticOf(error));
        dependencies.sound?.("error");
      } finally {
        pending = null;
        autoReserve();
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
    if (!started || stopped || !state.supported || !state.preferences.value.automaticCheck || pending || downloading || reservations.isReserved()) return;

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
        pruneUpdateCache(dependencies.downloadRoot(), dependencies.current);
        const restored = reservations.restoreApplication(state.preferences.value);
        if (restored) change(restored);
      } catch (error) {
        dependencies.log({ id: "error.updates.apply" }, "error", diagnosticOf(error));
      }
      if (dependencies.legacyDownloadRoot) {
        try {
          removeLegacyDownloads(dependencies.legacyDownloadRoot(), dependencies.platform, dependencies.arch);
        } catch (error) {
          dependencies.log({ id: "error.updates.download" }, "warning", diagnosticOf(error));
        }
      }
      try {
        change({ notes: dependencies.notes.startup(state.preferences.value.automaticNotes) });
      } catch (error) {
        dependencies.log({ id: "error.updates.notes" }, "error", diagnosticOf(error));
      }
    }
    schedule();
  }

  function setPreferences({ expectedRevision, value }: UpdatePreferenceChange) {
    if (stopped || state.application.phase === "applying") throw new ApplicationFailure({ id: "error.updates.unavailable" });
    if (expectedRevision !== state.preferences.revision) throw new ApplicationFailure({ id: "error.settings.conflict" });

    const previous = state.preferences.value;
    if (UPDATE_SETTING_IDS.every((key) => value[key] === previous[key])) return;
    if (value.deferredVersion !== previous.deferredVersion && value.deferredVersion !== null && value.deferredVersion !== state.candidate?.version) throw new ApplicationFailure({ id: "error.invalid.request" });

    const preferences = dependencies.settings.writeVersioned(UPDATE_PREFERENCES, expectedRevision, value);

    if (value.channel !== previous.channel) {
      if (reservations.isReserved()) cancelApplication(false);
      generation += 1;
      if (transfer && !transfer.signal.aborted) {
        transfer.abort();
        dependencies.log({ id: "log.updates.download.cancelled" });
      }

      downloaded = [];
      cancelledVersion = null;
      reservationAttempt = null;
      attemptedAt = null;
      announcedVersion = null;

      change({ preferences, candidate: null, status: "idle", download: INITIAL_DOWNLOAD_STATE, application: INITIAL_UPDATE_APPLY });
    } else {
      if (reservations.isReserved() && !value.automaticInstall) cancelApplication(false);
      change({ preferences });
    }

    if (value.automaticCheck !== previous.automaticCheck) dependencies.log({ id: value.automaticCheck ? "log.updates.automaticCheck.enabled" : "log.updates.automaticCheck.disabled" });
    if (value.deferredVersion !== previous.deferredVersion) {
      if (announcedVersion === previous.deferredVersion) announcedVersion = null;
      dependencies.log({ id: value.deferredVersion === null ? "log.updates.defer.cleared" : "log.updates.defer.saved" });
    }
    if (value.channel !== previous.channel) dependencies.log({ id: `log.updates.channel.${value.channel}` });
    if (value.interval !== previous.interval) dependencies.log({ id: `log.updates.interval.${value.interval}` });
    if (value.automaticInstall !== previous.automaticInstall) {
      dependencies.log({ id: value.automaticInstall ? "log.updates.automaticInstall.enabled" : "log.updates.automaticInstall.disabled" });
      if (value.automaticInstall) {
        cancelledVersion = null;
        reservationAttempt = null;
        reservations.clearFailedAttempt();
        if (!state.candidate && !pending && !downloading) void check(false);
        else if (state.candidate && !pending && !downloading) void acquire(state.candidate);
      }
    }
    if (value.applyTiming !== previous.applyTiming) dependencies.log({ id: `log.updates.applyTiming.${value.applyTiming}` });
    if (value.backupBeforeUpdate !== previous.backupBeforeUpdate) dependencies.log({ id: value.backupBeforeUpdate ? "log.updates.backup.enabled" : "log.updates.backup.disabled" });
    if (value.automaticNotes !== previous.automaticNotes) {
      dependencies.log({ id: value.automaticNotes ? "log.updates.automaticNotes.enabled" : "log.updates.automaticNotes.disabled" });
      if (!value.automaticNotes && state.notes) acknowledgeNotes(state.notes.version);
    }
    if (value.automaticCheck && !previous.automaticCheck) attemptedAt = null;

    autoReserve();
    schedule();
  }

  function acquire(candidate: ReleaseCandidate): Promise<void> {
    if (downloading) return downloading;
    if (stopped || reservations.isReserved()) return Promise.resolve();

    const assets = candidate.assets.filter((asset) => asset.digest !== null);
    if (assets.length !== candidate.assets.length) {
      dependencies.log({ id: "error.updates.download.digest" }, "warning");
      dependencies.sound?.("warning");
    }

    const total = assets.reduce((sum, asset) => sum + asset.size, 0);

    const requestedGeneration = generation;
    const controller = new AbortController();
    const signal = AbortSignal.any([lifetime.signal, controller.signal]);
    transfer = controller;

    const previous = downloaded;
    downloaded = [];
    const valid = () => !stopped && requestedGeneration === generation && !signal.aborted;

    change({
      application: INITIAL_UPDATE_APPLY,
      download: { status: "downloading", name: null, received: 0, total }
    });

    downloading = (async () => {
      try {
        const files = await acquireReleaseFiles({
          request: dependencies.request,
          root: dependencies.downloadRoot(),
          version: candidate.version,
          assets,
          installer: dependencies.installer,
          signal,
          progress: (name, received) => {
            if (valid()) change({
              download: { status: "downloading", name, received, total }
            });
          },
          verifying: () => {
            if (valid()) change({
              download: { ...state.download, status: "verifying" }
            });
          },
          failed: (error) => {
            if (valid()) dependencies.log(error instanceof ApplicationFailure ? error.error : { id: "error.updates.download" }, "error", failureDetailOf(error));
          }
        });
        if (!valid()) return;

        downloaded = files;
        const selected = reservations.preferredUpdate(downloaded);
        if (downloaded.length) {
          change({
            application: { phase: "idle", capability: selected ? "restart" : "none" },
            download: { status: "ready", name: selected?.asset.name ?? downloaded[0]!.asset.name, received: downloaded.reduce((sum, item) => sum + item.asset.size, 0), total }
          });
          if (previous.length !== downloaded.length || previous.some((item) => !downloaded.some((next) => next.version === item.version && next.asset.digest === item.asset.digest))) dependencies.log({ id: "log.updates.download.verified" });
        } else {
          change({
            download: { ...state.download, status: "failed" }
          });
          dependencies.sound?.("error");
        }
      } catch (error) {
        if (stopped || requestedGeneration !== generation) return;
        if (controller.signal.aborted) {
          cancelledVersion = candidate.version;
          downloaded = [];
          change({ download: INITIAL_DOWNLOAD_STATE });

          dependencies.log({ id: "log.updates.download.cancelled" });
        } else {
          change({
            download: { ...state.download, status: "failed" }
          });
          dependencies.log({ id: "error.updates.download" }, "error", diagnosticOf(error));
          dependencies.sound?.("error");
        }
      } finally {
        transfer = null;
        downloading = null;

        autoReserve();
        schedule();
      }
    })();
    return downloading;
  }

  function cancelDownload() {
    if (!transfer || transfer.signal.aborted) return false;
    transfer.abort();
    return true;
  }

  async function revealDownload() {
    if ((state.preferences.value.automaticInstall && state.application.capability !== "none") || !downloaded.length || stopped || state.candidate?.version !== downloaded[0]?.version) throw new ApplicationFailure({ id: "error.updates.unavailable" });
    for (const update of downloaded) verifyDownloadedAsset(update.path, update.asset);

    await dependencies.revealDownload(dirname(downloaded[0]!.path));
    dependencies.log({ id: "log.updates.download.revealed" });
    return true;
  }

  function autoReserve() {
    if (stopped || pending || downloading || reservations.isReserved() || !state.preferences.value.automaticInstall || state.application.phase !== "idle" || !state.candidate || cancelledVersion === state.candidate.version || state.download.status !== "ready") return;

    const update = reservations.preferredUpdate(downloaded);
    const attempt = `${state.candidate.version}:${update?.asset.name ?? "unavailable"}:${update?.asset.digest ?? ""}`;
    if (reservationAttempt === attempt) return;

    reservationAttempt = attempt;
    if (!update) {
      change({ application: INITIAL_UPDATE_APPLY });
      if (!downloaded.some((item) => item.signature)) dependencies.log({ id: "error.updates.signature.missing" }, "warning");
      else if (!downloaded.some((item) => dependencies.installer.licenceCompatible(item))) dependencies.log({ id: "error.updates.licence" }, "warning");
      return;
    }

    try {
      reservations.reserveApplication(update);
      clearTimeout(timer);
      change({
        application: { phase: "reserved", capability: "restart" }
      });
    } catch (error) {
      change({ application: INITIAL_UPDATE_APPLY });
      dependencies.log({ id: "error.updates.apply" }, "error", diagnosticOf(error));
    }
  }

  function cancelApplication(reschedule = true): boolean {
    if (state.application.phase !== "reserved") return false;

    const version = reservations.cancelApplication();
    if (version === null) return false;

    cancelledVersion = version;
    change({ application: INITIAL_UPDATE_APPLY });

    dependencies.log({ id: "log.updates.apply.cancelled" });
    if (reschedule) schedule();
    return true;
  }

  function beginRestart(): boolean {
    if (!state.preferences.value.automaticInstall || !reservations.isReserved() || state.application.phase !== "reserved") return false;

    change({
      application: { ...state.application, phase: "applying" }
    });
    return true;
  }

  function beginShutdown(allowUpdate: boolean) {
    if (allowUpdate && state.preferences.value.automaticInstall && state.preferences.value.applyTiming === "restart") beginRestart();

    stopped = true;
    clearTimeout(timer);
    lifetime.abort();
  }

  function prepareRestart(shutdownFailure?: unknown, restart = true): (() => void) | null {
    if (state.application.phase !== "applying") return null;

    return reservations.prepareRestart(state.preferences.value.backupBeforeUpdate, shutdownFailure, restart);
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
    cancelDownload,
    revealDownload,
    cancelApplication,
    beginRestart,
    beginShutdown,
    prepareRestart,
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
