/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SEARCH_MODE_LOGS, SEARCH_SCOPE_LOGS } from "../../../config/settings/operation/search-log";
import type { Storage } from "../../../storage/entry";
import { SEARCH_PREFERENCES, SEARCH_SCOPES, isSearchChange, isSearchHistoryChange } from "../../../config/settings/operation/search";
import type { SearchChange, SearchHistoryChange, SearchSnapshot } from "../../../config/settings/operation/search";
import { ApplicationFailure } from "../../../config/shared/messages/failure";
import type { LogId, Message } from "../../../config/shared/messages/types";

export function createSearchSettings(settings: Storage["settings"]) {
  let record = settings.readVersioned(SEARCH_PREFERENCES);
  let preferencesRevision = record.revision;
  let historyEpoch = record.revision;
  let effectiveRevision: number | null = null;
  let pendingRevision: number | null = null;

  return {
    snapshot: (): SearchSnapshot => ({ ...record, preferencesRevision, historyEpoch, effectiveRevision }),
    clearObservation(): boolean {
      if (effectiveRevision === null) return false;

      effectiveRevision = null;
      return true;
    },
    observe(revision: number) {
      if (revision !== preferencesRevision || effectiveRevision === revision) return { changed: false, applied: false };

      effectiveRevision = revision;
      const applied = pendingRevision === revision;
      if (applied) pendingRevision = null;
      return { changed: true, applied };
    },
    change(change: SearchChange): Message<LogId>[] {
      if (!isSearchChange(change)) throw new ApplicationFailure({ id: "error.invalid.request" });
      if (change.expectedRevision !== preferencesRevision) throw new ApplicationFailure({ id: "error.settings.conflict" });

      const scopes = SEARCH_SCOPES.filter((scope) => change.value.scopes.includes(scope));
      const messages: Message<LogId>[] = [];

      for (const scope of SEARCH_SCOPES) {
        if (scopes.includes(scope) !== record.value.scopes.includes(scope)) messages.push({ id: scopes.includes(scope) ? SEARCH_SCOPE_LOGS[scope].enabled : SEARCH_SCOPE_LOGS[scope].disabled });
      }
      if (change.value.saveHistory !== record.value.saveHistory) messages.push({ id: change.value.saveHistory ? "log.search.history.enabled" : "log.search.history.disabled" });
      if (change.value.limit !== record.value.limit) messages.push(change.value.limit === null ? { id: "log.search.limit.unlimited" } : {
        id: "log.search.limit.saved",
        params: { count: change.value.limit }
      });
      if (change.value.mode !== record.value.mode) messages.push({ id: SEARCH_MODE_LOGS[change.value.mode] });

      if (!messages.length) return messages;

      const policyChanged = change.value.saveHistory !== record.value.saveHistory;
      record = settings.writeVersioned(SEARCH_PREFERENCES, record.revision, { ...change.value, scopes, history: change.value.saveHistory ? record.value.history : [] });

      preferencesRevision = record.revision;
      pendingRevision = preferencesRevision;
      if (policyChanged) historyEpoch = record.revision;
      return messages;
    },
    history(change: SearchHistoryChange): boolean {
      if (!isSearchHistoryChange(change)) throw new ApplicationFailure({ id: "error.invalid.request" });
      if (change.expectedRevision !== historyEpoch) {
        if (change.query !== null) return false;
        throw new ApplicationFailure({ id: "error.settings.conflict" });
      }
      if (change.query !== null && !record.value.saveHistory) return false;

      const query = change.query?.trim();
      const history = query === undefined ? [] : [query, ...record.value.history.filter((entry) => entry !== query)];
      if (history.length === record.value.history.length && history.every((entry, index) => entry === record.value.history[index])) return false;

      record = settings.writeVersioned(SEARCH_PREFERENCES, record.revision, { ...record.value, history });
      if (change.query === null) historyEpoch = record.revision;
      return true;
    }
  };
}

export type SearchSettings = ReturnType<typeof createSearchSettings>;
