/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { Storage } from "../../../storage/entry";
import { createGlobalRegistration } from "../../lifecycle/global-registration";
import type { NativeGlobalShortcut, RegisteredShortcut } from "../../lifecycle/global-registration";
import { GLOBAL_SHORTCUT, isGlobalShortcutChange } from "../../../config/settings/operation/global-shortcut";
import type { GlobalShortcutChange, GlobalShortcutSnapshot } from "../../../config/settings/operation/global-shortcut";
import { reservedShortcuts } from "../../../config/settings/operation/shortcut-key";
import { ApplicationFailure, diagnosticOf } from "../../../config/shared/messages/failure";
import type { ErrorId, LogId, Message } from "../../../config/shared/messages/types";

function appliedMessage(value: string | null): Message<LogId> {
  return value === null ? { id: "log.shortcuts.global.disabled" } : {
    id: "log.shortcuts.global.applied",
    params: { key: value }
  };
}

export function createGlobalShortcut(settings: Storage["settings"], registration: NativeGlobalShortcut, platform: string = process.platform) {
  const native = createGlobalRegistration(registration);
  const reserved = reservedShortcuts(platform);
  let record = settings.readVersioned(GLOBAL_SHORTCUT);
  let effective: RegisteredShortcut | null = null;
  let failure: Message<ErrorId> | null = null;
  let reveal: (() => void) | null = null;
  let conflicts: ((value: string) => boolean) | null = null;

  function register(value: string): RegisteredShortcut {
    if (reserved.includes(value) || conflicts?.(value)) throw new ApplicationFailure({ id: "error.shortcuts.conflict" });

    return native.acquire(value, (binding) => {
      if (effective === binding) reveal?.();
    });
  }

  function markFailure(error: unknown) {
    failure = error instanceof ApplicationFailure ? error.error : { id: "error.shortcuts.global.registration" };
  }

  function rollback(candidate: RegisteredShortcut | null, previous: RegisteredShortcut | null, original: string | null, restoreStored: boolean, error: unknown): never {
    const failures: string[] = [];
    if (restoreStored) {
      try {
        record = settings.writeVersioned(GLOBAL_SHORTCUT, record.revision, original);
      } catch (storageFailure) {
        failures.push(diagnosticOf(storageFailure));
      }
    }

    if (candidate && candidate !== previous) {
      try {
        native.release(candidate);
      } catch (releaseFailure) {
        failures.push(diagnosticOf(releaseFailure));
      }
    }

    if (previous) {
      try {
        if (!native.active(previous)) {
          effective = null;
          effective = register(previous.value);
        }
      } catch (registrationFailure) {
        effective = null;
        failures.push(diagnosticOf(registrationFailure));
      }
    }

    if (failures.length) {
      failure = { id: "error.shortcuts.global.release" };
      throw new ApplicationFailure(failure, [diagnosticOf(error), ...failures].join("\n"));
    }

    throw error;
  }

  return {
    snapshot(): GlobalShortcutSnapshot {
      const state = { stored: record.value, timing: GLOBAL_SHORTCUT.timing };
      const active = effective?.value ?? null;

      if (failure) return {
        record,
        application: { ...state, status: "failed", effective: active, error: failure }
      };
      if (reveal && active === record.value) return {
        record,
        application: { ...state, status: "applied", effective: active }
      };

      return {
        record,
        application: { ...state, status: "pending", effective: active }
      };
    },
    connect(onReveal: () => void, hasConflict: (value: string) => boolean): Message<LogId> | null {
      reveal = onReveal;
      conflicts = hasConflict;
      if (record.value === null) return null;

      try {
        effective = register(record.value);
        failure = null;
        return appliedMessage(effective.value);
      } catch (error) {
        markFailure(error);
        throw error;
      }
    },
    change(change: GlobalShortcutChange): readonly Message<LogId>[] {
      if (!isGlobalShortcutChange(change)) throw new ApplicationFailure({ id: "error.invalid.request" });
      if (!reveal) throw new ApplicationFailure({ id: "error.shortcuts.global.registration" });
      if (change.expectedRevision !== record.revision) throw new ApplicationFailure({ id: "error.settings.conflict" });

      const next = change.value;
      const original = record.value;

      let previous = effective;
      if (previous) {
        try {
          if (!native.active(previous)) {
            effective = null;
            previous = null;
          }
        } catch (error) {
          effective = null;
          markFailure(error);
          throw error;
        }
      }

      const previousValue = previous?.value ?? null;
      if (next === original && next === previousValue && failure === null) return [];

      let candidate: RegisteredShortcut | null;
      try {
        native.releaseExcept(previous);
        candidate = next === null ? null : next === previousValue ? previous : register(next);
      } catch (error) {
        if (error instanceof ApplicationFailure && error.error.id === "error.shortcuts.global.release") markFailure(error);
        throw error;
      }

      const saved = next !== original;
      try {
        if (saved) record = settings.writeVersioned(GLOBAL_SHORTCUT, record.revision, next);
      } catch (error) {
        return rollback(candidate, previous, original, false, error);
      }

      try {
        if (previous && previous !== candidate) native.release(previous);
      } catch (error) {
        return rollback(candidate, previous, original, saved, error);
      }

      effective = candidate;
      failure = null;

      const logs: Message<LogId>[] = [];
      if (saved) logs.push(next === null ? { id: "log.shortcuts.global.cleared" } : {
        id: "log.shortcuts.global.saved",
        params: { key: next }
      });

      logs.push(appliedMessage(next));
      return logs;
    },
    dispose() {
      reveal = null;
      conflicts = null;
      effective = null;

      native.releaseExcept(null);
    }
  };
}

export type GlobalShortcutSettings = ReturnType<typeof createGlobalShortcut>;
