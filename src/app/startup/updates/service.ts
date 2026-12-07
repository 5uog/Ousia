/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { INITIAL_UPDATE_APPLY } from "../../../config/settings/updates/application";
import { SETTING_KEYS } from "../../../config/storage/paths";
import { isRecord } from "../../../config/shared/validation";
import type { InstallableUpdate, UpdateInstaller, UpdateReservation } from "./installer";
import { INITIAL_DOWNLOAD_STATE, INITIAL_UPDATE_SNAPSHOT } from "../../../config/settings/updates/state";
import type { UpdateSnapshot } from "../../../config/settings/updates/state";
import { RELEASE_SOURCE, isReleaseVersion, acceptsReleaseChannel, compareProductVersions, releaseTagUrl, selectRelease } from "../../../config/settings/updates/release";
import { ApplicationFailure, diagnosticOf, failureDetailOf } from "../../../config/shared/messages/failure";
import type { ErrorId, LogId, Message } from "../../../config/shared/messages/types";
import type { Level } from "../../../config/event-stream/logging";
import { UPDATE_BACKOFF_MS, UPDATE_INTERVAL_MS, UPDATE_PREFERENCES } from "../../../config/settings/updates/preferences";
import type { UpdatePreferenceChange } from "../../../config/settings/updates/preferences";
import type { Settings } from "../../../storage/entry";
import { cachedAsset, pruneUpdateCache, removeLegacyDownloads, updateCacheDirectory, verifyDownloadedAsset } from "./download";
import type { ReleaseCandidate } from "../../../config/settings/updates/release";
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
  legacyDownloadRoot?: () => string;
  backup: () => string;
  installer: UpdateInstaller;
  revealDownload: (directory: string) => void | Promise<void>;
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
  let downloaded: InstallableUpdate[] = [];
  let reservation: UpdateReservation | null = null;
  let cancelledVersion: string | null = null;
  let failedVersion: string | null = null;
  let failedNames: string[] = [];
  let reservationAttempt: string | null = null;

  function change(next: Partial<UpdateSnapshot>) {
    state = { ...state, ...next };
    dependencies.changed();
  }

  function check(manual = true): Promise<void> {
    if (!state.supported || stopped) throw new ApplicationFailure({ id: "error.updates.unavailable" });
    if (reservation) return Promise.resolve();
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
        if (manual || (candidate && candidate.version !== announcedVersion && candidate.version !== state.preferences.value.deferredVersion)) dependencies.log({ id: candidate ? "log.updates.available" : "log.updates.current" });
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
        pruneUpdateCache(dependencies.downloadRoot(), dependencies.current);
        restoreApplication();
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
    if (value.automaticCheck === previous.automaticCheck && value.interval === previous.interval && value.channel === previous.channel && value.deferredVersion === previous.deferredVersion && value.automaticInstall === previous.automaticInstall && value.automaticNotes === previous.automaticNotes && value.backupBeforeUpdate === previous.backupBeforeUpdate && value.applyTiming === previous.applyTiming) return;
    if (value.deferredVersion !== previous.deferredVersion && value.deferredVersion !== null && value.deferredVersion !== state.candidate?.version) throw new ApplicationFailure({ id: "error.invalid.request" });

    const preferences = dependencies.settings.writeVersioned(UPDATE_PREFERENCES, expectedRevision, value);
    if (value.channel !== previous.channel) {
      if (reservation) cancelApplication(false);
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
      if (reservation && !value.automaticInstall) cancelApplication(false);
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
        failedVersion = null;
        failedNames = [];
        dependencies.settings.write(SETTING_KEYS.updateAttempt, null);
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
    if (stopped || reservation) return Promise.resolve();
    const assets = candidate.assets.filter((asset) => asset.digest !== null);
    if (assets.length !== candidate.assets.length) dependencies.log({ id: "error.updates.download.digest" }, "warning");

    const total = assets.reduce((sum, asset) => sum + asset.size, 0);
    const requestedGeneration = generation;
    const controller = new AbortController();
    const signal = AbortSignal.any([lifetime.signal, controller.signal]);
    transfer = controller;
    const previous = downloaded;
    downloaded = [];
    let received = 0;
    const valid = () => !stopped && requestedGeneration === generation && !signal.aborted;
    change({
      application: INITIAL_UPDATE_APPLY,
      download: { status: "downloading", name: null, received: 0, total }
    });
    downloading = (async () => {
      try {
        const directory = updateCacheDirectory(dependencies.downloadRoot(), candidate.version);
        for (const asset of assets) {
          signal.throwIfAborted();
          try {
            const path = await cachedAsset(dependencies.request, asset, directory, signal, (bytes) => {
              if (valid()) change({
                download: { status: "downloading", name: asset.name, received: received + bytes, total }
              });
            }, () => {
              if (valid()) change({
                download: { ...state.download, status: "verifying" }
              });
            });
            let signature: string | null = null;
            if (asset.signature && dependencies.installer.hasTrustKey) {
              const proof = await cachedAsset(dependencies.request, asset.signature, directory, signal, () => undefined, () => undefined);
              signature = readFileSync(proof, "utf8");
              dependencies.installer.verifySignature(candidate.version, asset, signature);
            }
            signal.throwIfAborted();
            if (valid()) downloaded.push({ path, asset, version: candidate.version, signature });
          } catch (error) {
            if (signal.aborted) throw error;
            // Retain hash-verified bytes; a bad proof must not trigger another artifact transfer.
            if (valid()) dependencies.log(error instanceof ApplicationFailure ? error.error : { id: "error.updates.download" }, "error", failureDetailOf(error));
          }
          received += asset.size;
        }
        if (!valid()) return;
        const selected = preferredUpdate();
        if (downloaded.length) {
          change({
            application: { phase: "idle", capability: selected ? "restart" : "none" },
            download: { status: "ready", name: selected?.asset.name ?? downloaded[0]!.asset.name, received: downloaded.reduce((sum, item) => sum + item.asset.size, 0), total }
          });
          if (previous.length !== downloaded.length || previous.some((item) => !downloaded.some((next) => next.version === item.version && next.asset.digest === item.asset.digest))) dependencies.log({ id: "log.updates.download.verified" });
        } else change({
          download: { ...state.download, status: "failed" }
        });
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

  function preferredUpdate(): InstallableUpdate | undefined {
    // The installer determines compatibility with the running installation. A failed
    // installer is excluded for this version; the other authenticated Windows format
    // can then be selected without another network transfer.
    return downloaded.find((item) => item.signature && dependencies.installer.canInstall(item.asset) && (failedVersion !== item.version || !failedNames.includes(item.asset.name)));
  }

  function cancelDownload() {
    if (!transfer || transfer.signal.aborted) return false;
    transfer.abort();
    return true;
  }

  async function revealDownload() {
    if (state.preferences.value.automaticInstall || !downloaded.length || stopped || state.candidate?.version !== downloaded[0]?.version) throw new ApplicationFailure({ id: "error.updates.unavailable" });
    for (const update of downloaded) verifyDownloadedAsset(update.path, update.asset);
    await dependencies.revealDownload(dirname(downloaded[0]!.path));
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
    const saved = dependencies.settings.read(SETTING_KEYS.updateReservation);
    if (isRecord(attempt) && isReleaseVersion(attempt.version)) {
      if ((compareProductVersions(dependencies.current, attempt.version) ?? -1) >= 0) {
        dependencies.log({ id: "log.updates.applied" });
        dependencies.settings.write(SETTING_KEYS.updateAttempt, null);
        dependencies.settings.write(SETTING_KEYS.updateReservation, null);
        dependencies.installer.cleanReservations();
        return;
      }
      // Older attempts did not persist a filename. Block all formats for that
      // version until the user deliberately enables installation again.
      failedVersion = attempt.version;
      failedNames = Array.isArray(attempt.names) ? attempt.names.filter((name): name is string => typeof name === "string") : dependencies.installer.artifactNames(attempt.version);
      dependencies.log({ id: "error.updates.apply" }, "warning", typeof attempt.failure === "string" ? attempt.failure : undefined);
      if (saved !== undefined && saved !== null) {
        // The prior installer may still be using its staged file. Retain it until
        // success or a new reservation; never fetch it again merely on startup.
        dependencies.settings.write(SETTING_KEYS.updateReservation, null);
      }
      return;
    }
    if (saved === undefined || saved === null) {
      dependencies.installer.cleanReservations();
      return;
    }
    try {
      const update = dependencies.installer.restore(saved);
      if (!state.preferences.value.automaticInstall || !acceptsReleaseChannel(state.preferences.value.channel, update.version)) {
        dependencies.settings.write(SETTING_KEYS.updateReservation, null);
        dependencies.installer.discard(saved as UpdateReservation);
        return;
      }
      reservation = saved as UpdateReservation;
      dependencies.installer.cleanReservations(reservation.directory);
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
      dependencies.installer.cleanReservations();
      dependencies.log({ id: "error.updates.apply" }, "warning", diagnosticOf(error));
    }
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
  }

  function autoReserve() {
    if (stopped || pending || downloading || reservation || !state.preferences.value.automaticInstall || state.application.phase !== "idle" || !state.candidate || cancelledVersion === state.candidate.version || state.download.status !== "ready") return;
    const update = preferredUpdate();
    const attempt = `${state.candidate.version}:${update?.asset.name ?? "unavailable"}:${update?.asset.digest ?? ""}`;
    if (reservationAttempt === attempt) return;
    reservationAttempt = attempt;
    if (!update) {
      change({ application: INITIAL_UPDATE_APPLY });
      if (!downloaded.some((item) => item.signature)) dependencies.log({ id: "error.updates.signature.missing" }, "warning");
      return;
    }
    try {
      reserveApplication(update);
    } catch (error) {
      change({ application: INITIAL_UPDATE_APPLY });
      dependencies.log({ id: "error.updates.apply" }, "error", diagnosticOf(error));
    }
  }

  function cancelApplication(reschedule = true): boolean {
    if (!reservation || state.application.phase !== "reserved") return false;
    const previous = reservation;
    dependencies.settings.write(SETTING_KEYS.updateReservation, null);
    reservation = null;
    cancelledVersion = previous.version;
    change({ application: INITIAL_UPDATE_APPLY });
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
    if (!state.preferences.value.automaticInstall || !reservation || state.application.phase !== "reserved") return false;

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
    if (!reservation || state.application.phase !== "applying") return null;

    const version = reservation.version;
    try {
      if (shutdownFailure !== undefined) throw shutdownFailure;

      const update = dependencies.installer.restore(reservation);
      backupBeforeApply();
      const names = [...new Set([...(failedVersion === version ? failedNames : []), update.asset.name])];
      dependencies.settings.write(SETTING_KEYS.updateAttempt, { version, names, failure: null });
      // Keep the reservation until the running version confirms installation.
      return () => dependencies.installer.launch(update, restart);
    } catch (error) {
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
