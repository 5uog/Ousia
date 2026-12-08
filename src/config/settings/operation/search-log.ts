/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { LogId, ParameterlessMessageId } from "../../shared/messages/types";
import type { SearchScope, SearchMode } from "./search";

type SearchLog = Extract<LogId, ParameterlessMessageId>;
export const SEARCH_SCOPE_LOGS = Object.freeze({
  pages: { enabled: "log.search.scope.pages.enabled", disabled: "log.search.scope.pages.disabled" },
  settings: { enabled: "log.search.scope.settings.enabled", disabled: "log.search.scope.settings.disabled" },
  history: { enabled: "log.search.scope.history.enabled", disabled: "log.search.scope.history.disabled" }
} as const satisfies Record<SearchScope, {
  enabled: SearchLog;
  disabled: SearchLog
}>);
export const SEARCH_MODE_LOGS = Object.freeze({ exact: "log.search.mode.exact", partial: "log.search.mode.partial", fuzzy: "log.search.mode.fuzzy" } as const satisfies Record<SearchMode, SearchLog>);
