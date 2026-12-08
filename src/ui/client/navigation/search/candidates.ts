/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_REGIONAL } from "../../../../config/settings/regional/preferences";
import type { RegionalValues } from "../../../../config/settings/regional/preferences";
import { formatHistoryTimestamp } from "../../calculation/history-timestamp";
import { SEARCH_TARGETS } from "../../../../config/ui/navigation/navigation";
import type { Page } from "../../../../config/ui/navigation/navigation";
import type { SettingsCategory } from "../../../../config/ui/navigation/settings-categories";
import { jobSearchTarget } from "../../../../config/ui/navigation/search-history";
import type { SearchScope } from "../../../../config/settings/operation/search";
import type { JobRecord } from "../../../../config/jobs/contract";
import type { Language } from "../../../../config/settings/appearance/appearance";
import type { Message } from "../../../../config/shared/messages/types";

export type SearchCandidate = Readonly<{
  page: Page;
  category?: SettingsCategory;
  target: string;
  scope: SearchScope;
  label: string;
  terms: readonly string[]
}>;

export function searchCandidates(jobs: readonly JobRecord[], language: Language, text: (message: Message) => string, regional: RegionalValues = DEFAULT_REGIONAL): SearchCandidate[] {
  const targets: SearchCandidate[] = SEARCH_TARGETS.map((target) => {
    const label = text({ id: target.label });

    return {
      ...target,
      scope: "category" in target ? "settings" : "pages",
      label,
      terms: [label]
    };
  });

  for (const job of jobs) {
    const kind = text({ id: `ui.jobs.kind.${job.manifest.input.kind}` });
    const date = formatHistoryTimestamp(job.manifest.createdAt, language, regional);
    const label = text({
      id: "ui.search.job",
      params: { kind, date }
    });

    targets.push({
      page: "jobs",
      target: jobSearchTarget(job.id),
      scope: "history",
      label,
      terms: [label, kind, date, job.manifest.createdAt, job.id, text({ id: "ui.jobs.history" })]
    });
  }

  return targets;
}
