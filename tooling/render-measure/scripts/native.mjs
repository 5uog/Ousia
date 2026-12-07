/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";
import { captureRawNative } from "../src/native/raw-session.mjs";
import messages from "../../messages/src/catalog.cjs";

try {
  const [directory, ...extra] = process.argv.slice(2);
  if (!directory || extra.length) throw new Error(messages.errorText("tooling.render_measure.invalid", process.argv.slice(2).join(" ")));
  process.exitCode = await captureRawNative(directory);
} catch (error) {
  console.error(messages.errorText("tooling.render_measure.unavailable", error instanceof Error ? error.stack : error));
  process.exitCode = 1;
}
