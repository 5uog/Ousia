/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { appendFileSync } from "node:fs";
import { fixtureContext } from "./context.fixture.mjs";

const args = process.argv.slice(2);
const { calls, scenario, npmFailure } = fixtureContext();
appendFileSync(calls, `${JSON.stringify(args)}\n`);
if (args[0] === "--version") {
  if (scenario.versionFails) process.exitCode = npmFailure;
  else process.stdout.write(`${scenario.npmVersion}\n`);
} else if (scenario.installFails) process.exitCode = npmFailure;
