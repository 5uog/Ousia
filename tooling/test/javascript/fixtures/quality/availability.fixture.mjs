/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { appendFileSync } from "node:fs";
import { fixtureContext } from "./context.fixture.mjs";

export function requireDependencyIdle() {
  const { calls, guardCall } = fixtureContext();
  appendFileSync(calls, `${JSON.stringify(guardCall)}\n`);
}
