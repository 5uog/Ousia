/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useState } from "react";
import { PROJECTION } from "../../../config/runtime/contract";
import type { CalculationInput } from "../../../config/runtime/contract";
import type { Message } from "../../../config/shared/messages/types";
import { UI_TARGETS } from "../../../config/ui/navigation";
import { ContextualHelp } from "../contextual-help";

type Props = {
  text: (message: Message) => string;
  busy: boolean;
  submit: (input: CalculationInput) => Promise<void>
};
export function ProjectionForm({ text, busy, submit }: Props) {
  const [currency, setCurrency] = useState("JPY");
  const [initial, setInitial] = useState("0");
  const [contribution, setContribution] = useState("0");
  const [monthlyRate, setMonthlyRate] = useState("");
  const [months, setMonths] = useState("360");
  const [scale, setScale] = useState("0");
  const fields = [
    { id: UI_TARGETS.jobs, label: "ui.jobs.initial", value: initial, change: setInitial },
    { id: "projectionContribution", label: "ui.jobs.contribution", value: contribution, change: setContribution },
    { id: "projectionRate", label: "ui.jobs.monthly_rate", value: monthlyRate, change: setMonthlyRate, help: "ui.jobs.help.rate" },
    { id: "projectionMonths", label: "ui.jobs.months", value: months, change: setMonths, help: "ui.jobs.help.months" },
    {
      id: "projectionCurrency",
      label: "ui.jobs.currency",
      value: currency,
      change: (value: string) => setCurrency(value.toUpperCase())
    },
    { id: "projectionScale", label: "ui.jobs.scale", value: scale, change: setScale, help: "ui.jobs.help.scale" }
  ] as const;
  return (<section className="calculation-panel">
    <h3 className="contextual-help-anchor">{text({ id: "ui.jobs.kind.projection" })}<ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: "ui.jobs.help.projection" })} /></h3>
    <form className="calculation-form" onSubmit={(event) => {
      event.preventDefault();
      void submit({ kind: "projection", currency, initial, contribution, monthlyRate, months: months === "" ? -1 : Number(months), scale: scale === "" ? -1 : Number(scale) });
    }}>
      <fieldset className="field-grid calculation-fields" disabled={busy}>
        {fields.map((field) => {
          const withAction = field.id === "projectionScale";
          const control = (<input id={field.id} required type={field.id === "projectionMonths" || field.id === "projectionScale" ? "number" : "text"} inputMode={field.id === "projectionCurrency" ? "text" : field.id === "projectionMonths" || field.id === "projectionScale" ? "numeric" : "decimal"} min={field.id === "projectionMonths" ? PROJECTION.minimumMonths : field.id === "projectionScale" ? 0 : undefined} max={field.id === "projectionMonths" ? PROJECTION.maximumMonths : field.id === "projectionScale" ? PROJECTION.maximumScale : undefined} step={field.id === "projectionMonths" || field.id === "projectionScale" ? 1 : undefined} value={field.value} onChange={(event) => field.change(event.currentTarget.value)} />);
          return (<div className={withAction ? "field calculation-action-field" : "field"} key={field.id}>
            <span className="contextual-help-anchor"><label htmlFor={field.id}>{text({ id: field.label })}</label>{"help" in field && <ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: field.help })} />}</span>
            {withAction ? <div className="field-action-row">{control}<button className="quiet-button calculation-submit" type="submit" disabled={busy}>{text({ id: "ui.jobs.submit" })}</button></div> : control}
          </div>);
        })}
      </fieldset>
    </form>
  </section>);
}
