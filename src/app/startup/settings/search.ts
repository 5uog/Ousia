/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { Storage } from "../../../storage/entry";
import { SEARCH_PREFERENCES, SEARCH_SCOPES, isSearchChange } from "../../../config/settings/operation/search";
import type { SearchChange } from "../../../config/settings/operation/search";
import { ApplicationFailure } from "../../../config/shared/messages/failure";
import type { LogId, Message } from "../../../config/shared/messages/types";

export function createSearchSettings(settings: Storage["settings"]) {
  let record = settings.readVersioned(SEARCH_PREFERENCES);

  return {
    snapshot: () => record,
    change(change: SearchChange): Message<LogId>[] {
      if (!isSearchChange(change)) throw new ApplicationFailure({ id: "error.invalid.request" });
      if (change.expectedRevision !== record.revision) throw new ApplicationFailure({ id: "error.settings.conflict" });

      const scopes = SEARCH_SCOPES.filter((scope) => change.value.scopes.includes(scope));
      const messages: Message<LogId>[] = [];
      for (const scope of SEARCH_SCOPES) {
        if (scopes.includes(scope) !== record.value.scopes.includes(scope)) messages.push({ id: scopes.includes(scope) ? `log.search.scope.${scope}.enabled` : `log.search.scope.${scope}.disabled` });
      }
      if (!messages.length) return messages;

      record = settings.writeVersioned(SEARCH_PREFERENCES, record.revision, { ...change.value, scopes });
      return messages;
    }
  };
}

export type SearchSettings = ReturnType<typeof createSearchSettings>;
