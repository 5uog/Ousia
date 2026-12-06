/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { TooltipTarget } from "../overlays/contextual-help";
import { useEffect, useRef, useState } from "react";
import { isActiveJob } from "../../../config/jobs/contract";
import type { JobRecord } from "../../../config/jobs/contract";
import type { Language } from "../../../config/settings/appearance/appearance";
import type { Message } from "../../../config/shared/messages/types";
import { iconUrl } from "../../../config/ui/assets";
import { formatDecimal } from "./projection-result";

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

function RemovalConfirmation({ text, close, confirm }: {
  text: Props["text"];
  close: () => void;
  confirm: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (<dialog className="settings-section confirmation-dialog" aria-label={text({ id: "ui.jobs.remove_confirm" })} ref={dialog} onCancel={(event) => {
    event.preventDefault();
    close();
  }}>
    <form method="dialog" onSubmit={(event) => {
      event.preventDefault();
      confirm();
    }}>
      <h3>{text({ id: "ui.jobs.remove_confirm" })}</h3>
      <div className="confirmation-actions">
        <button className="quiet-button" type="button" onClick={close}>{text({ id: "ui.cancel" })}</button>
        <button className="quiet-button" type="submit">{text({ id: "ui.jobs.remove" })}</button>
      </div>
    </form>
  </dialog>);
}

export function JobHistory({ jobs, selected, language, text, select, removing, removalError, remove }: Props) {
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const records = jobs.filter((job) => !isActiveJob(job.state));
  const target = records.find((job) => job.id === confirmation);

  return (<section className="settings-section calculation-panel">
    <h3>{text({ id: "ui.jobs.history" })}</h3>
    {!records.length && <p className="calculation-empty">{text({ id: "ui.jobs.empty" })}</p>}
    {removalError && <p className="calculation-error" role="alert">{text(removalError)}</p>}
    {records.map((job) => {
      const input = job.manifest.input;

      return (<div className="calculation-history-entry" key={job.id}>
        <button className="calculation-history-row" type="button" aria-pressed={selected === job.id} onClick={() => select(job.id)}>
          <time dateTime={job.manifest.createdAt}>{new Date(job.manifest.createdAt).toLocaleString(language)}</time>
          {input.kind === "projection" ? <span className="calculation-history-conditions">
            <TooltipTarget description={text({ id: "ui.jobs.initial" })}><span><span className="calculation-number">{formatDecimal(input.initial, language)}</span>{` ${input.currency}`}</span></TooltipTarget>
            <TooltipTarget description={text({ id: "ui.jobs.contribution" })}><span><span className="calculation-number">{formatDecimal(input.contribution, language)}</span>{` ${input.currency} / `}{text({ id: "ui.jobs.month_unit" })}</span></TooltipTarget>
            <TooltipTarget description={text({ id: "ui.jobs.monthly_rate" })}><span><span className="calculation-number">{formatDecimal(input.monthlyRate, language)}</span>{"%"}</span></TooltipTarget>
            <TooltipTarget description={text({ id: "ui.jobs.months" })}><span><span className="calculation-number">{input.months}</span>{" "}{text({ id: "ui.jobs.month_unit" })}</span></TooltipTarget>
          </span> : <span>{text({ id: `ui.jobs.kind.${input.kind}` })}</span>}
          {(job.state === "failed" || job.state === "cancelled") && <span className="calculation-state" data-state={job.state}>{text({ id: `ui.jobs.state.${job.state}` })}</span>}
        </button>
        <TooltipTarget description={text({ id: "ui.jobs.remove" })}><button className="log-icon-action calculation-history-remove" type="button" aria-label={text({ id: "ui.jobs.remove" })} disabled={removing.includes(job.id)} onClick={() => setConfirmation(job.id)}><img src={iconUrl("clear")} alt="" aria-hidden="true" /></button></TooltipTarget>
      </div>);
    })}
    {target && <RemovalConfirmation text={text} close={() => setConfirmation(null)} confirm={() => {
      setConfirmation(null);
      remove(target.id);
    }} />}
  </section>);
}
