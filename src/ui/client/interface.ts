/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { InterfaceObservation, InterfaceValues } from "../../config/settings/interface";
import { desktop } from "./transport";

export function projectInterface(values: InterfaceValues): InterfaceObservation["values"] {
  return { uiScale: desktop.projectUiScale(values.uiScale) };
}
