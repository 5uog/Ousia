/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useContext } from "react";
import { RegionalContext } from "../../client/regional/context";
import { formatMoney } from "../../client/regional/money-format";
import type { Language } from "../../../config/settings/appearance/appearance";

type Props = {
  value: string;
  currency: string;
  language: Language;
  metric?: boolean
};

export function Money({ value, currency, language, metric = false }: Props) {
  const regional = useContext(RegionalContext);
  const display = formatMoney(value, currency, language, regional);

  return (<><span className="calculation-number">{display.amount}</span>{metric ? <small>{display.unit}</small> : ` ${display.unit}`}</>);
}
