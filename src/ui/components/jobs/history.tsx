/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { isActiveJob } from "../../../config/jobs/contract";
import type { JobRecord } from "../../../config/jobs/contract";
import type { Language } from "../../../config/settings/appearance";
import type { Message } from "../../../config/shared/messages/types";

type Props = {
  jobs: readonly JobRecord[];
  selected: string | null;
  cancelling: readonly string[];
  language: Language;
  text: (message: Message) => string;
  select: (id: string) => void;
  cancel: (id: string) => void
};
export function JobHistory({ jobs, selected, cancelling, language, text, select, cancel }: Props) {
  const active = jobs.filter((job) => isActiveJob(job.state)).reverse();
  const history = jobs.filter((job) => !isActiveJob(job.state));
  return (<div className="calculation-history">
    <section className="settings-section calculation-panel">
      <h3>{text({ id: "ui.jobs.queue" })}</h3>
      {!active.length && <p className="calculation-empty" role="status">{text({ id: "ui.jobs.queue_empty" })}</p>}
      {active.map((job) => (<article className="calculation-record" key={job.id}>
        <div className="calculation-result-heading"><button className="calculation-record-link" type="button" aria-pressed={selected === job.id} onClick={() => select(job.id)}>{text({ id: `ui.jobs.kind.${job.manifest.input.kind}` })}</button><span className="calculation-state" data-state={job.state} role="status">{text({ id: `ui.jobs.state.${job.state}` })}</span></div>
        {job.state !== "queued" && <div className="calculation-progress"><progress className="runtime-progress" aria-label={text({ id: "ui.jobs.progress" })} max={job.progress?.total ?? 1} value={job.progress?.total === null || !job.progress ? undefined : job.progress.processed} /><span>{job.progress?.total === null || !job.progress ? text({ id: "ui.jobs.stage.calculation" }) : `${job.progress.processed} / ${job.progress.total}`}</span></div>}
        <div className="settings-actions"><button className="quiet-button" type="button" disabled={job.state === "cancel_requested" || cancelling.includes(job.id)} onClick={() => cancel(job.id)}>{text({ id: "ui.cancel" })}</button></div>
      </article>))}
    </section>
    <section className="settings-section calculation-panel">
      <h3>{text({ id: "ui.jobs.history" })}</h3>
      {!history.length && <p className="calculation-empty">{text({ id: "ui.jobs.empty" })}</p>}
      {history.map((job) => (<button className="calculation-history-row" key={job.id} type="button" aria-pressed={selected === job.id} onClick={() => select(job.id)}><span><strong>{text({ id: `ui.jobs.kind.${job.manifest.input.kind}` })}</strong><time dateTime={job.manifest.createdAt}>{new Date(job.manifest.createdAt).toLocaleString(language)}</time></span><span className="calculation-state" data-state={job.state}>{text({ id: `ui.jobs.state.${job.state}` })}</span></button>))}
    </section>
  </div>);
}
