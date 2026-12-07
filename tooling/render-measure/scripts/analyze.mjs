/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";

import { resolve } from "node:path";
import { analyzeSession, compareSessions } from "../src/analysis/session.mjs";
import { CAPTURE } from "../config/contract.mjs";
import { ANALYSIS } from "../config/analysis.mjs";
import messages from "../../messages/src/catalog.cjs";

try {
  const args = process.argv.slice(2);
  if (args.length === 1) {
    analyzeSession(resolve(args[0]));
    console.log(messages.logText("tooling.render_measure.analysis", resolve(args[0], CAPTURE.summary)));
  } else if (args.length === 2) {
    compareSessions(resolve(args[0]), resolve(args[1]));
    console.log(messages.logText("tooling.render_measure.analysis", resolve(args[1], ANALYSIS.comparison)));
  } else throw new Error(messages.errorText("tooling.render_measure.invalid", args.join(" ")));
} catch (error) {
  console.error(messages.errorText("tooling.render_measure.unavailable", error instanceof Error ? error.stack : error));
  process.exitCode = 1;
}
