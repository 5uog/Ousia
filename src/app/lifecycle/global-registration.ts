/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { globalShortcut } from "electron";
import { ApplicationFailure, diagnosticOf } from "../../config/shared/messages/failure";

export type NativeGlobalShortcut = Pick<typeof globalShortcut, "register" | "isRegistered" | "unregister">;
export type RegisteredShortcut = Readonly<{
  value: string
}>;

export function createGlobalRegistration(registration: NativeGlobalShortcut) {
  const owned = new Map<string, RegisteredShortcut>();

  function release(binding: RegisteredShortcut): void {
    if (owned.get(binding.value) !== binding) return;

    try {
      registration.unregister(binding.value);
      if (registration.isRegistered(binding.value)) throw new ApplicationFailure({ id: "error.shortcuts.global.release" });

      owned.delete(binding.value);
    } catch (error) {
      if (error instanceof ApplicationFailure) throw error;
      throw new ApplicationFailure({ id: "error.shortcuts.global.release" }, diagnosticOf(error));
    }
  }

  function acquire(value: string, invoke: (binding: RegisteredShortcut) => void): RegisteredShortcut {
    const binding = { value };

    try {
      if (owned.has(value) || registration.isRegistered(value)) throw new ApplicationFailure({ id: "error.shortcuts.global.registration" });

      owned.set(value, binding);
      if (!registration.register(value, () => invoke(binding))) {
        owned.delete(value);
        throw new ApplicationFailure({ id: "error.shortcuts.global.registration" });
      }
      if (!registration.isRegistered(value)) {
        owned.delete(value);
        throw new ApplicationFailure({ id: "error.shortcuts.global.registration" });
      }

      return binding;
    } catch (error) {
      if (owned.get(value) === binding) {
        try {
          release(binding);
        } catch (cleanup) {
          throw new ApplicationFailure({ id: "error.shortcuts.global.release" }, [diagnosticOf(error), diagnosticOf(cleanup)].join("\n"));
        }
      }

      if (error instanceof ApplicationFailure) throw error;
      throw new ApplicationFailure({ id: "error.shortcuts.global.registration" }, diagnosticOf(error));
    }
  }

  function active(binding: RegisteredShortcut): boolean {
    if (owned.get(binding.value) !== binding) return false;

    try {
      if (registration.isRegistered(binding.value)) return true;

      owned.delete(binding.value);
      return false;
    } catch (error) {
      throw new ApplicationFailure({ id: "error.shortcuts.global.registration" }, diagnosticOf(error));
    }
  }

  function releaseExcept(current: RegisteredShortcut | null): void {
    const failures: string[] = [];
    for (const binding of owned.values()) {
      if (binding === current) continue;

      try {
        release(binding);
      } catch (error) {
        failures.push(diagnosticOf(error));
      }
    }

    if (failures.length) throw new ApplicationFailure({ id: "error.shortcuts.global.release" }, failures.join("\n"));
  }

  return { acquire, active, release, releaseExcept };
}
