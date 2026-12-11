/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useContext } from "react";
import { RegionalContext } from "../../client/regional/context";
import { formatGroupedInteger } from "../../client/regional/decimal-format";
import { useState } from "react";
import { PROJECTION } from "../../../config/runtime/contract";
import type { CalculationInput, ProjectionInput } from "../../../config/runtime/contract";
import type { Language } from "../../../config/settings/appearance/appearance";
import type { Message } from "../../../config/shared/messages/types";
import { PROJECTION_DEFAULT_MONTHLY_RATE, PROJECTION_DEFAULTS, INVALID_PROJECTION_INTEGER, DEFAULT_ANNUAL_RETURN } from "../../../config/ui/calculation/form";
import { PERCENT_FACTOR } from "../../../config/ui/calculation/percentage";
import { UI_TARGETS } from "../../../config/ui/navigation/navigation";
import { ContextualHelp } from "../overlays/contextual-help";

type Props = {
  text: (message: Message) => string;
  language: Language;
  busy: boolean;
  restored: ProjectionInput | undefined;
  submit: (input: CalculationInput) => Promise<void>
};

export function ProjectionForm({ text, language, busy, restored, submit }: Props) {
  const regional = useContext(RegionalContext);
  const [currency, setCurrency] = useState(restored?.currency ?? PROJECTION_DEFAULTS.currency);
  const [initial, setInitial] = useState(restored?.initial ?? PROJECTION_DEFAULTS.initial);
  const [contribution, setContribution] = useState(restored?.contribution ?? PROJECTION_DEFAULTS.contribution);
  const [monthlyRate, setMonthlyRate] = useState(restored?.monthlyRate ?? PROJECTION_DEFAULT_MONTHLY_RATE);
  const [months, setMonths] = useState(String(restored?.months ?? PROJECTION_DEFAULTS.months));
  const [scale, setScale] = useState(String(restored?.scale ?? PROJECTION_DEFAULTS.scale));

  const fields = [
    { id: UI_TARGETS.projectionInitial, label: "ui.jobs.initial", value: initial, change: setInitial },
    { id: UI_TARGETS.projectionContribution, label: "ui.jobs.contribution", value: contribution, change: setContribution },
    { id: UI_TARGETS.projectionRate, label: "ui.jobs.monthly_rate", value: monthlyRate, change: setMonthlyRate, help: text({
      id: "ui.jobs.help.rate",
      params: { minimumRate: `−${-PROJECTION.minimumRatePercent}`, annualRate: String(DEFAULT_ANNUAL_RETURN * PERCENT_FACTOR) }
    }) },
    { id: UI_TARGETS.projectionMonths, label: "ui.jobs.months", value: months, change: setMonths, help: text({
      id: "ui.jobs.help.months",
      params: { minimum: String(PROJECTION.minimumMonths), maximum: formatGroupedInteger(BigInt(PROJECTION.maximumMonths), language, regional) }
    }) },
    {
      id: UI_TARGETS.projectionCurrency,
      label: "ui.jobs.currency",
      value: currency,
      change: (value: string) => setCurrency(value.toUpperCase())
    },
    { id: UI_TARGETS.projectionScale, label: "ui.jobs.scale", value: scale, change: setScale, help: text({ id: "ui.jobs.help.scale" }) }
  ] as const;

  return (<section className="calculation-panel">
    <h3 className="contextual-help-anchor">{text({ id: "ui.jobs.kind.projection" })}<ContextualHelp label={text({ id: "ui.help.info" })} description={text({ id: "ui.jobs.help.projection" })} required /></h3>
    <form className="calculation-form" onSubmit={(event) => {
      event.preventDefault();
      void submit({ kind: "projection", currency, initial, contribution, monthlyRate, months: months === "" ? INVALID_PROJECTION_INTEGER : Number(months), scale: scale === "" ? INVALID_PROJECTION_INTEGER : Number(scale) });
    }}>
      <fieldset className="field-grid calculation-fields" disabled={busy}>
        {fields.map((field) => {
          const control = (<input id={field.id} required type={field.id === UI_TARGETS.projectionMonths || field.id === UI_TARGETS.projectionScale ? "number" : "text"} inputMode={field.id === UI_TARGETS.projectionCurrency ? "text" : field.id === UI_TARGETS.projectionMonths || field.id === UI_TARGETS.projectionScale ? "numeric" : "decimal"} min={field.id === UI_TARGETS.projectionMonths ? PROJECTION.minimumMonths : field.id === UI_TARGETS.projectionScale ? 0 : undefined} max={field.id === UI_TARGETS.projectionMonths ? PROJECTION.maximumMonths : field.id === UI_TARGETS.projectionScale ? PROJECTION.maximumScale : undefined} step={field.id === UI_TARGETS.projectionMonths || field.id === UI_TARGETS.projectionScale ? 1 : undefined} value={field.value} onChange={(event) => field.change(event.currentTarget.value)} />);

          return (<div className="field" key={field.id}>
            <span className="contextual-help-anchor"><label htmlFor={field.id}>{text({ id: field.label })}</label>{"help" in field && <ContextualHelp label={text({ id: "ui.help.info" })} description={field.help} required />}</span>
            {control}
          </div>);
        })}
        <div className="field calculation-action">
          <span aria-hidden="true">{text({ id: "ui.jobs.submit" })}</span>
          <button id={UI_TARGETS.projectionSubmit} className="quiet-button calculation-submit" type="submit" disabled={busy}>{text({ id: "ui.jobs.submit" })}</button>
        </div>
      </fieldset>
    </form>
  </section>);
}
