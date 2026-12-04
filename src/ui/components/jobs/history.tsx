/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useEffect, useRef, useState } from "react";
import { isActiveJob } from "../../../config/jobs/contract";
import type { JobRecord } from "../../../config/jobs/contract";
import type { Language } from "../../../config/settings/appearance";
import type { Message } from "../../../config/shared/messages/types";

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
      <div className="confirmation-actions"><button className="quiet-button" type="button" onClick={close}>{text({ id: "ui.cancel" })}</button><button className="quiet-button" type="submit">{text({ id: "ui.jobs.remove" })}</button></div>
    </form>
  </dialog>);
}
export function JobHistory({ jobs, selected, language, text, select, removing, removalError, remove }: Props) {
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const target = jobs.find((job) => job.id === confirmation && !isActiveJob(job.state));
  return (<section className="settings-section calculation-panel">
    <h3>{text({ id: "ui.jobs.history" })}</h3>
    {!jobs.length && <p className="calculation-empty">{text({ id: "ui.jobs.empty" })}</p>}
    {removalError && <p className="calculation-error" role="alert">{text(removalError)}</p>}
    {jobs.map((job) => (<div className="calculation-history-entry" key={job.id}><button className="calculation-history-row" type="button" aria-pressed={selected === job.id} onClick={() => select(job.id)}><span><strong>{text({ id: `ui.jobs.kind.${job.manifest.input.kind}` })}</strong><time dateTime={job.manifest.createdAt}>{new Date(job.manifest.createdAt).toLocaleString(language)}</time></span><span className="calculation-state" data-state={job.state}>{text({ id: `ui.jobs.state.${job.state}` })}</span></button>{!isActiveJob(job.state) && <button className="quiet-button calculation-history-remove" type="button" disabled={removing.includes(job.id)} onClick={() => setConfirmation(job.id)}>{text({ id: "ui.jobs.remove" })}</button>}</div>))}
    {target && <RemovalConfirmation text={text} close={() => setConfirmation(null)} confirm={() => {
      setConfirmation(null);
      remove(target.id);
    }} />}
  </section>);
}
