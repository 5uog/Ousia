/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";
import { BROKER } from "../config/native-broker.mjs";
import { runBroker } from "../src/native/broker/worker.mjs";
import { captureRawNative } from "../src/native/raw-session.mjs";
import messages from "../../messages/src/catalog.cjs";

try {
  const args = process.argv.slice(2);
  if (args[0] === BROKER.argument) {
    const [, directory, results, parent, path, hash] = args;
    if (args.length !== 6 || !directory || !results || !parent || !path || !hash) throw new Error(messages.errorText("tooling.render_measure.invalid", args.join(" ")));
    await runBroker(directory, results, Number(parent), path, hash);
  } else {
    const [directory, ...extra] = args;
    if (!directory || extra.length) throw new Error(messages.errorText("tooling.render_measure.invalid", args.join(" ")));
    process.exitCode = await captureRawNative(directory);
  }
} catch (error) {
  console.error(messages.errorText("tooling.render_measure.unavailable", error instanceof Error ? error.stack : error));
  process.exitCode = 1;
}
