/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

interface ExitConfirmation {
  enabled: () => boolean;
  stopping: () => boolean;
  confirm: () => Promise<boolean>;
  exit: () => void;
  log: (id: "log.app.quit.requested" | "log.app.quit.cancelled" | "log.app.quit.confirmed") => void;
  failure: (error: unknown) => void;
}

export function createExitConfirmation({ enabled, stopping, confirm, exit, log, failure }: ExitConfirmation) {
  let pending = false;

  async function request() {
    if (stopping() || pending) return;

    if (!enabled()) {
      log("log.app.quit.requested");
      exit();
      return;
    }

    pending = true;
    try {
      const accepted = await confirm();
      if (stopping()) return;

      if (!accepted) {
        log("log.app.quit.cancelled");
        return;
      }

      log("log.app.quit.confirmed");
      exit();
    } catch (error) {
      if (!stopping()) failure(error);
    } finally {
      pending = false;
    }
  }

  return { request };
}
