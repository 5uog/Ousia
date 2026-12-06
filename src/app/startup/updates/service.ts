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
import { listReleases } from "./github";

type Dependencies = {
  current: string;
  platform: string;
  arch: string;
  supported: boolean;
  request: typeof fetch;
  openRelease: (url: string) => Promise<void>;
  changed: () => void;
  log: (message: Message<LogId | ErrorId>, level?: Level, diagnostic?: string) => void
};

export function createUpdateService(dependencies: Dependencies) {
  let state: UpdateSnapshot = { ...INITIAL_UPDATE_SNAPSHOT, supported: dependencies.supported };
  let pending: Promise<void> | null = null;
  let stopped = false;
  const lifetime = new AbortController();

  function change(next: Partial<UpdateSnapshot>) {
    state = { ...state, ...next };
    dependencies.changed();
  }

  function check(): Promise<void> {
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
        dependencies.log({ id: candidate ? "log.updates.available" : "log.updates.current" });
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

  return { snapshot: () => state, check, openRelease, dispose() { stopped = true; lifetime.abort(); } };
}

export type UpdateService = ReturnType<typeof createUpdateService>;
