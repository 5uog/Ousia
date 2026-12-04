/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { JobRecord } from "../../../config/jobs/contract";
import type { Language } from "../../../config/settings/appearance";
import type { Message } from "../../../config/shared/messages/types";

type Props = {
  jobs: readonly JobRecord[];
  selected: string | null;
  language: Language;
  text: (message: Message) => string;
  select: (id: string) => void
};
export function JobHistory({ jobs, selected, language, text, select }: Props) {
  return (<section className="settings-section calculation-panel">
    <h3>{text({ id: "ui.jobs.history" })}</h3>
    {!jobs.length && <p className="calculation-empty">{text({ id: "ui.jobs.empty" })}</p>}
    {jobs.map((job) => (<button className="calculation-history-row" key={job.id} type="button" aria-pressed={selected === job.id} onClick={() => select(job.id)}><span><strong>{text({ id: `ui.jobs.kind.${job.manifest.input.kind}` })}</strong><time dateTime={job.manifest.createdAt}>{new Date(job.manifest.createdAt).toLocaleString(language)}</time></span><span className="calculation-state" data-state={job.state}>{text({ id: `ui.jobs.state.${job.state}` })}</span></button>))}
  </section>);
}
