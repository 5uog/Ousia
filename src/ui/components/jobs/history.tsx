/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { WORKER_KIND } from "../../../constants/worker";
import { formatMoney } from "../../client/regional/money-format";

import { formatMonthDuration, formatMonthlyContribution } from "../../client/regional/projection-format";

import { Money } from "./money";
import { useContext } from "react";
import { RegionalContext } from "../../client/regional/context";
import { jobSearchTarget } from "../../../config/ui/navigation/search-history";
import { TooltipTarget } from "../overlays/contextual-help";
import { isActiveJob } from "../../../config/jobs/schemas/contract";
import type { JobRecord } from "../../../config/jobs/schemas/contract";
import type { Language } from "../../../config/settings/appearance/appearance";
import type { Message } from "../../../config/shared/messages/types";
import { iconUrl } from "../../../config/ui/assets";
import { formatDecimal } from "../../client/regional/decimal-format";
import { formatTimestamp } from "../../client/regional/datetime";

type Props = {
  jobs: readonly JobRecord[];
  selected: string | null;
  language: Language;
  text: (message: Message) => string;
  select: (id: string) => void;
  removing: readonly string[];
  removalError: Message | null;
  remove: (id: string) => void
};

export function JobHistory({ jobs, selected, language, text, select, removing, removalError, remove }: Props) {
  const regional = useContext(RegionalContext);
  const records = jobs.filter((job) => !isActiveJob(job.state));

  return (<section className="settings-section calculation-panel">
    <h3>{text({ id: "ui.jobs.history" })}</h3>
    {!records.length && <p className="calculation-empty">{text({ id: "ui.jobs.empty" })}</p>}
    {removalError && <p className="calculation-error" role="alert">{text(removalError)}</p>}
    {records.map((job) => {
      const input = job.manifest.input;
      const conditions = input.kind === WORKER_KIND.projection ? (() => {
        const initial = formatMoney(input.initial, input.currency, language, regional);
        const contribution = formatMonthlyContribution(input.contribution, input.currency, language, regional);
        const rate = `${formatDecimal(input.monthlyRate, language, regional, regional.percentPrecision)}%`;
        const duration = formatMonthDuration(input.months, language, regional);
        const description = text({
          id: "ui.jobs.history.conditions",
          params: { initial: `${initial.amount} ${initial.unit}`, contribution, rate, duration }
        });
        return { contribution, rate, duration, description };
      })() : null;

      return (<div className="calculation-history-entry" key={job.id}>
        <TooltipTarget description={conditions?.description}><button id={jobSearchTarget(job.id)} className="calculation-history-row" type="button" aria-pressed={selected === job.id} onClick={() => select(job.id)}>
          <time dateTime={job.manifest.createdAt}>{formatTimestamp(job.manifest.createdAt, language, regional)}</time>
          {input.kind === WORKER_KIND.projection && conditions ? <span className="calculation-history-conditions">
            <span><Money value={input.initial} currency={input.currency} language={language} /></span>
            <span className="calculation-number">{conditions.contribution}</span>
            <span className="calculation-number">{conditions.rate}</span>
            <span className="calculation-number">{conditions.duration}</span>
          </span> : <span>{text({ id: `ui.jobs.kind.${input.kind}` })}</span>}
          {(job.state === "failed" || job.state === "cancelled") && <span className="calculation-state" data-state={job.state}>{text({ id: `ui.jobs.state.${job.state}` })}</span>}
        </button></TooltipTarget>
        <TooltipTarget description={text({ id: "ui.jobs.remove" })}><button className="icon-action calculation-history-remove" type="button" aria-label={text({ id: "ui.jobs.remove" })} disabled={removing.includes(job.id)} onClick={() => remove(job.id)}><img src={iconUrl("clear")} alt="" aria-hidden="true" /></button></TooltipTarget>
      </div>);
    })}
  </section>);
}
