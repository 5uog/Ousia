/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { INITIAL_UPDATE_APPLY } from "../../../config/settings/updates/application";
import type { UpdateApplyRequest } from "../../../config/settings/updates/application";
import { SETTING_KEYS } from "../../../config/storage/paths";
import { exactRecord } from "../../../config/shared/validation";
import type { InstallableUpdate, UpdateInstaller, UpdateReservation } from "./installer";
import { INITIAL_DOWNLOAD_STATE, INITIAL_UPDATE_SNAPSHOT } from "../../../config/settings/updates/state";
import type { UpdateSnapshot } from "../../../config/settings/updates/state";
import { RELEASE_SOURCE, isReleaseVersion, acceptsReleaseChannel, releaseTagUrl, selectRelease } from "../../../config/settings/updates/release";
import { ApplicationFailure, diagnosticOf } from "../../../config/shared/messages/failure";
import type { ErrorId, LogId, Message } from "../../../config/shared/messages/types";
import type { Level } from "../../../config/event-stream/logging";
import { UPDATE_BACKOFF_MS, UPDATE_INTERVAL_MS, UPDATE_PREFERENCES } from "../../../config/settings/updates/preferences";
import type { UpdatePreferenceChange } from "../../../config/settings/updates/preferences";
import type { Settings } from "../../../storage/entry";
import { downloadAsset, verifyDownloadedAsset } from "./download";
import type { ReleaseNotes } from "./notes";
import { listReleases, ReleaseRequestFailure } from "./github";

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
  backup: () => string;
  installer: UpdateInstaller;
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
  let downloaded: InstallableUpdate | null = null;
  let reservation: UpdateReservation | null = null;
  let automaticAttempt: string | null = null;
  let automaticReservationAttempt: InstallableUpdate | null = null;

  function change(next: Partial<UpdateSnapshot>) {
    state = { ...state, ...next };
    dependencies.changed();
  }

  function check(manual = true): Promise<void> {
    if (!state.supported || stopped) throw new ApplicationFailure({ id: "error.updates.unavailable" });
    if (reservation) throw new ApplicationFailure({ id: "error.updates.reserved" });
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
          change({ download: INITIAL_DOWNLOAD_STATE, application: INITIAL_UPDATE_APPLY });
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

        change({ status: "failed", candidate: null, download: INITIAL_DOWNLOAD_STATE, application: INITIAL_UPDATE_APPLY });
        downloaded = null;
        dependencies.log({ id: "error.updates.check" }, "error", diagnosticOf(error));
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
    if (!started || stopped || !state.supported || !state.preferences.value.automaticCheck || pending || downloading || reservation) return;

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
        restoreApplication();
      } catch (error) {
        dependencies.log({ id: "error.updates.apply" }, "error", diagnosticOf(error));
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
    if (value.automaticCheck === previous.automaticCheck && value.interval === previous.interval && value.channel === previous.channel && value.deferredVersion === previous.deferredVersion && value.automaticDownload === previous.automaticDownload && value.automaticNotes === previous.automaticNotes && value.backupBeforeUpdate === previous.backupBeforeUpdate && value.applyTiming === previous.applyTiming) return;
    if (value.deferredVersion !== previous.deferredVersion && value.deferredVersion !== null && value.deferredVersion !== state.candidate?.version) throw new ApplicationFailure({ id: "error.invalid.request" });

    const preferences = dependencies.settings.writeVersioned(UPDATE_PREFERENCES, expectedRevision, value);
    if (value.channel !== previous.channel) {
      if (reservation) cancelApplication(false);
      generation += 1;
      if (transfer && !transfer.signal.aborted) {
        transfer.abort();
        dependencies.log({ id: "log.updates.download.cancelled" });
      }
      downloaded = null;
      automaticAttempt = null;
      attemptedAt = null;
      announcedVersion = null;
      change({ preferences, candidate: null, status: "idle", download: INITIAL_DOWNLOAD_STATE, application: INITIAL_UPDATE_APPLY });
    } else {
      if (reservation && value.applyTiming === "manual" && previous.applyTiming !== "manual") cancelApplication(false);
      change({ preferences });
    }
    if (value.automaticCheck !== previous.automaticCheck) dependencies.log({ id: value.automaticCheck ? "log.updates.automaticCheck.enabled" : "log.updates.automaticCheck.disabled" });
    if (value.deferredVersion !== previous.deferredVersion) {
      if (announcedVersion === previous.deferredVersion) announcedVersion = null;
      dependencies.log({ id: value.deferredVersion === null ? "log.updates.defer.cleared" : "log.updates.defer.saved" });
    }
    if (value.channel !== previous.channel) dependencies.log({ id: `log.updates.channel.${value.channel}` });
    if (value.interval !== previous.interval) dependencies.log({ id: `log.updates.interval.${value.interval}` });
    if (value.automaticDownload !== previous.automaticDownload) {
      dependencies.log({ id: value.automaticDownload ? "log.updates.automaticDownload.enabled" : "log.updates.automaticDownload.disabled" });
      if (value.automaticDownload) {
        automaticAttempt = null;
        autoDownload();
      }
    }
    if (value.applyTiming !== previous.applyTiming) {
      automaticReservationAttempt = null;
      dependencies.log({ id: `log.updates.applyTiming.${value.applyTiming}` });
    }
    if (value.backupBeforeUpdate !== previous.backupBeforeUpdate) dependencies.log({ id: value.backupBeforeUpdate ? "log.updates.backup.enabled" : "log.updates.backup.disabled" });
    if (value.automaticNotes !== previous.automaticNotes) {
      dependencies.log({ id: value.automaticNotes ? "log.updates.automaticNotes.enabled" : "log.updates.automaticNotes.disabled" });
      if (!value.automaticNotes && state.notes) acknowledgeNotes(state.notes.version);
    }
    if (value.automaticCheck && !previous.automaticCheck) attemptedAt = null;
    autoReserve();
    schedule();
  }

  function download(name: string): Promise<void> {
    if (reservation || stopped || !state.candidate || state.status === "checking") throw new ApplicationFailure({ id: "error.updates.unavailable" });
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
      application: INITIAL_UPDATE_APPLY,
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
        let signature: string | null = null;
        if (dependencies.installer.hasTrustKey && asset.signature) {
          const proof = await downloadAsset(dependencies.request, asset.signature, dependencies.downloadRoot(), AbortSignal.any([lifetime.signal, controller.signal]), () => undefined, () => undefined);
          signature = readFileSync(proof, "utf8");
          dependencies.installer.verifySignature(candidate.version, asset, signature);
        }
        if (stopped || requestedGeneration !== generation) return;
        controller.signal.throwIfAborted();

        downloaded = { path, asset, version: candidate.version, signature };
        change({
          application: { phase: "idle", capability: signature && dependencies.installer.canInstall(asset) ? "restart" : "manual" },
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
        autoReserve();
        schedule();
      }
    })();
    return downloading;
  }

  function autoDownload() {
    if (reservation || stopped || !state.preferences.value.automaticDownload || !state.candidate || downloading || automaticAttempt === state.candidate.version || downloaded?.version === state.candidate.version) return;

    const assets = state.candidate.assets.filter((entry) => entry.digest !== null);
    const asset = assets.find((entry) => dependencies.installer.hasTrustKey && entry.signature && dependencies.installer.canInstall(entry)) ?? assets[0];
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

  function restoreApplication() {
    const attempt = dependencies.settings.read(SETTING_KEYS.updateAttempt);
    if (exactRecord(attempt, ["version", "failure"]) && isReleaseVersion(attempt.version)) {
      if (attempt.failure === null && attempt.version === dependencies.current) dependencies.log({ id: "log.updates.applied" });
      else dependencies.log({ id: "error.updates.apply" }, "warning", typeof attempt.failure === "string" ? attempt.failure : undefined);
      dependencies.settings.write(SETTING_KEYS.updateAttempt, null);
    }

    const saved = dependencies.settings.read(SETTING_KEYS.updateReservation);
    if (saved === undefined || saved === null) return;
    try {
      const update = dependencies.installer.restore(saved);
      if (!acceptsReleaseChannel(state.preferences.value.channel, update.version)) throw new ApplicationFailure({ id: "error.updates.reserved" });

      reservation = saved as UpdateReservation;
      downloaded = update;
      change({
        candidate: {
          version: update.version,
          url: releaseTagUrl(update.version),
          assets: [update.asset]
        },
        status: "available",
        download: { status: "ready", name: update.asset.name, received: update.asset.size, total: update.asset.size },
        application: { phase: "reserved", capability: "restart" }
      });
    } catch (error) {
      dependencies.settings.write(SETTING_KEYS.updateReservation, null);
      dependencies.log({ id: "error.updates.apply" }, "warning", diagnosticOf(error));
    }
  }

  function requestApplication(request: UpdateApplyRequest): boolean {
    if (stopped || pending || downloading || reservation || !downloaded || state.candidate?.version !== request.version || downloaded.version !== request.version || downloaded.asset.name !== request.name || state.preferences.revision !== request.revision || state.application.phase !== "idle") throw new ApplicationFailure({ id: "error.updates.unavailable" });

    verifyDownloadedAsset(downloaded.path, downloaded.asset);
    if (state.application.capability === "manual") {
      backupBeforeApply();
      dependencies.revealDownload(downloaded.path);
      dependencies.log({ id: "log.updates.manual.prepared" });
      return false;
    }
    if (state.application.capability !== "restart") throw new ApplicationFailure({ id: "error.updates.unavailable" });

    reserveApplication(downloaded);
    return state.preferences.value.applyTiming === "manual";
  }

  function reserveApplication(update: InstallableUpdate) {
    const next = dependencies.installer.reserve(update);
    try {
      dependencies.settings.write(SETTING_KEYS.updateReservation, next);
    } catch (error) {
      dependencies.installer.discard(next);
      throw error;
    }
    reservation = next;
    clearTimeout(timer);
    change({
      application: { phase: "reserved", capability: "restart" }
    });
    dependencies.log({ id: "log.updates.apply.reserved" });
  }

  function autoReserve() {
    if (stopped || pending || downloading || reservation || !downloaded || state.candidate?.version !== downloaded.version || state.application.capability !== "restart" || state.application.phase !== "idle" || state.preferences.value.applyTiming !== "restart" || automaticReservationAttempt === downloaded) return;

    automaticReservationAttempt = downloaded;
    try {
      reserveApplication(downloaded);
    } catch (error) {
      dependencies.log({ id: "error.updates.apply" }, "error", diagnosticOf(error));
    }
  }

  function cancelApplication(reschedule = true): boolean {
    if (!reservation || state.application.phase !== "reserved") return false;

    const previous = reservation;
    dependencies.settings.write(SETTING_KEYS.updateReservation, null);
    reservation = null;
    if (downloaded) {
      downloaded = null;
      change({ download: INITIAL_DOWNLOAD_STATE, application: INITIAL_UPDATE_APPLY });
    } else change({
      application: { ...state.application, phase: "idle" }
    });
    try {
      dependencies.installer.discard(previous);
    } catch (error) {
      dependencies.log({ id: "error.updates.apply" }, "warning", diagnosticOf(error));
    }
    dependencies.log({ id: "log.updates.apply.cancelled" });
    if (reschedule) schedule();
    return true;
  }

  function beginRestart(): boolean {
    if (!reservation || state.application.phase !== "reserved") return false;

    change({
      application: { ...state.application, phase: "applying" }
    });
    return true;
  }

  function beginShutdown(allowUpdate: boolean) {
    if (allowUpdate && state.preferences.value.applyTiming === "restart") beginRestart();
    stopped = true;
    clearTimeout(timer);
    lifetime.abort();
  }

  function prepareRestart(shutdownFailure?: unknown, restart = true): (() => void) | null {
    if (!reservation || state.application.phase !== "applying") return null;

    const version = reservation.version;
    try {
      if (shutdownFailure !== undefined) throw shutdownFailure;

      const update = dependencies.installer.restore(reservation);
      backupBeforeApply();
      dependencies.settings.write(SETTING_KEYS.updateAttempt, { version, failure: null });
      dependencies.settings.write(SETTING_KEYS.updateReservation, null);
      return () => dependencies.installer.launch(update, restart);
    } catch (error) {
      dependencies.settings.write(SETTING_KEYS.updateAttempt, { version, failure: diagnosticOf(error) });
      dependencies.log({ id: "error.updates.apply" }, "error", diagnosticOf(error));
      return null;
    }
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
    requestApplication,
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
