/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SETTING_KEYS } from "../../../../config/storage/paths";
import { isRecord } from "../../../../config/shared/validation";
import { acceptsReleaseChannel, compareProductVersions, isReleaseVersion, releaseTagUrl } from "../../../../config/settings/updates/release";
import { diagnosticOf } from "../../../../config/shared/messages/failure";
import type { ErrorId, LogId, Message } from "../../../../config/shared/messages/types";
import type { Level } from "../../../../config/event-stream/logging";
import type { UpdatePreferences } from "../../../../config/settings/updates/preferences";
import type { UpdateSnapshot } from "../../../../config/settings/updates/state";
import type { Settings } from "../../../../storage/entry";
import type { InstallableUpdate, UpdateInstaller, UpdateReservation } from "./installer";

type Dependencies = {
  current: string;
  settings: Pick<Settings, "read" | "write">;
  backup: () => string;
  installer: UpdateInstaller;
  log: (message: Message<LogId | ErrorId>, level?: Level, diagnostic?: string) => void
};

export function createUpdateReservation(dependencies: Dependencies) {
  let reservation: UpdateReservation | null = null;
  let failedVersion: string | null = null;
  let failedNames: string[] = [];

  function clearFailedAttempt() {
    dependencies.settings.write(SETTING_KEYS.updateAttempt, null);
    failedVersion = null;
    failedNames = [];
  }

  function preferredUpdate(downloaded: readonly InstallableUpdate[]): InstallableUpdate | undefined {
    return downloaded.find((item) => item.signature && dependencies.installer.licenceCompatible(item) && dependencies.installer.canInstall(item.asset) && (failedVersion !== item.version || !failedNames.includes(item.asset.name)));
  }

  function backupBeforeApply(enabled: boolean) {
    if (!enabled) return;

    dependencies.backup();
    dependencies.log({ id: "log.updates.backup.created" });
  }

  function restoreApplication(preferences: UpdatePreferences): Partial<UpdateSnapshot> | undefined {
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
      if (!preferences.automaticInstall || !acceptsReleaseChannel(preferences.channel, update.version)) {
        dependencies.settings.write(SETTING_KEYS.updateReservation, null);
        dependencies.installer.discard(saved as UpdateReservation);
        return;
      }

      const restored = saved as UpdateReservation;
      dependencies.installer.cleanReservations(restored.directory);
      reservation = restored;
      return {
        candidate: {
          version: update.version,
          url: releaseTagUrl(update.version),
          assets: [update.asset]
        },
        status: "available",
        download: { status: "ready", name: update.asset.name, received: update.asset.size, total: update.asset.size },
        application: { phase: "reserved", capability: "restart" }
      };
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
  }

  function cancelApplication(): string | null {
    if (!reservation) return null;
    const previous = reservation;
    dependencies.settings.write(SETTING_KEYS.updateReservation, null);
    reservation = null;

    try {
      dependencies.installer.discard(previous);
    } catch (error) {
      dependencies.log({ id: "error.updates.apply" }, "warning", diagnosticOf(error));
    }
    return previous.version;
  }

  function prepareRestart(backupEnabled: boolean, shutdownFailure?: unknown, restart = true): (() => void) | null {
    if (!reservation) return null;

    const version = reservation.version;
    try {
      if (shutdownFailure !== undefined) throw shutdownFailure;

      const update = dependencies.installer.restore(reservation);

      backupBeforeApply(backupEnabled);

      const names = [...new Set([...(failedVersion === version ? failedNames : []), update.asset.name])];
      dependencies.settings.write(SETTING_KEYS.updateAttempt, { version, names, failure: null });
      // Keep the reservation until the running version confirms installation.
      return () => dependencies.installer.launch(update, restart);
    } catch (error) {
      dependencies.log({ id: "error.updates.apply" }, "error", diagnosticOf(error));
      return null;
    }
  }

  return {
    isReserved: () => reservation !== null,
    clearFailedAttempt,
    preferredUpdate,
    restoreApplication,
    reserveApplication,
    cancelApplication,
    prepareRestart
  };
}
