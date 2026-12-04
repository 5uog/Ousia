/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useState } from "react";
import { ROUNDING_MODES } from "../../../config/runtime/contract";
import type { CalculationInput, Rounding } from "../../../config/runtime/contract";
import type { Message } from "../../../config/shared/messages/types";

type Props = {
  text: (message: Message) => string;
  busy: boolean;
  submit: (input: CalculationInput) => Promise<void>
};
export function CalculationDiagnostics({ text, busy, submit }: Props) {
  const [kind, setKind] = useState<Exclude<CalculationInput["kind"], "projection">>("add");
  const [currency, setCurrency] = useState("JPY");
  const [otherCurrency, setOtherCurrency] = useState("JPY");
  const [amount, setAmount] = useState("100.00");
  const [otherAmount, setOtherAmount] = useState("0.25");
  const [quantity, setQuantity] = useState("1");
  const [scale, setScale] = useState("2");
  const [rounding, setRounding] = useState<Rounding>("half_even");
  const input: CalculationInput = kind === "reference" ? { kind } : kind === "add" ? { kind, currency, amount, otherCurrency, otherAmount } : { kind, currency, amount, quantity, scale: scale === "" ? -1 : Number(scale), rounding };
  return (<section className="calculation-panel calculation-diagnostics">
    <h3>{text({ id: "ui.jobs.diagnostics" })}</h3>
    <form onSubmit={(event) => {
      event.preventDefault();
      void submit(input);
    }}>
      <fieldset className="field-grid diagnostic-fields" data-kind={kind} disabled={busy}>
        <label className="field"><span>{text({ id: "ui.jobs.operation" })}</span><select value={kind} onChange={(event) => {
          const value = event.target.value;
          if (value === "add" || value === "multiply" || value === "reference") setKind(value);
        }}>{(["add", "multiply", "reference"] as const).map((value) => (<option key={value} value={value}>{text({ id: `ui.jobs.kind.${value}` })}</option>))}</select></label>
        {kind !== "reference" && (<>
          <label className="field"><span>{text({ id: "ui.jobs.currency" })}</span><input type="text" value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} /></label>
          <label className="field"><span>{text({ id: "ui.jobs.amount" })}</span><input type="text" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
        </>)}
        {kind === "add" && (<>
          <label className="field"><span>{text({ id: "ui.jobs.other_currency" })}</span><input type="text" value={otherCurrency} onChange={(event) => setOtherCurrency(event.target.value.toUpperCase())} /></label>
          <div className="field calculation-action-field"><label htmlFor="diagnosticOtherAmount">{text({ id: "ui.jobs.other_amount" })}</label><div className="field-action-row"><input id="diagnosticOtherAmount" type="text" inputMode="decimal" value={otherAmount} onChange={(event) => setOtherAmount(event.target.value)} /><button className="quiet-button" type="submit" disabled={busy}>{text({ id: "ui.jobs.submit" })}</button></div></div>
        </>)}
        {kind === "multiply" && (<>
          <label className="field"><span>{text({ id: "ui.jobs.quantity" })}</span><input type="text" inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
          <label className="field"><span>{text({ id: "ui.jobs.rounding" })}</span><select value={rounding} onChange={(event) => {
            const value = ROUNDING_MODES.find((mode) => mode === event.target.value);
            if (value) setRounding(value);
          }}>{ROUNDING_MODES.map((mode) => (<option key={mode} value={mode}>{text({ id: `ui.jobs.rounding.${mode}` })}</option>))}</select></label>
          <div className="field calculation-action-field"><label htmlFor="diagnosticScale">{text({ id: "ui.jobs.scale" })}</label><div className="field-action-row"><input id="diagnosticScale" type="number" min={0} max={18} step={1} value={scale} onChange={(event) => setScale(event.target.value)} /><button className="quiet-button" type="submit" disabled={busy}>{text({ id: "ui.jobs.submit" })}</button></div></div>
        </>)}
        {kind === "reference" && <button className="quiet-button" type="submit" disabled={busy}>{text({ id: "ui.jobs.submit" })}</button>}
      </fieldset>
    </form>
  </section>);
}
