/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnCommand } from "../../../repository/src/process.mjs";
import { requirePath } from "../../../repository/src/paths.mjs";
import { MEASUREMENT_NATIVE_MANIFEST } from "../../../repository/config/paths.mjs";
import { cargoCommand } from "../../../build/src/rust.mjs";
import { distribution } from "../../../build/src/distribution/distribution.mjs";
import { NATIVE_DRAG } from "../../config/native-drag.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { diagnostic, writeJson } from "../files.mjs";

/** @param {string} results @param {string} execution */
export function buildDragHelper(results, execution) {
  if (process.platform !== "win32") return null;
  const { rustTarget } = distribution();
  const target = join(execution, NATIVE_DRAG.buildDirectory);
  const command = cargoCommand();
  const args = ["build", "--locked", "--release", "--manifest-path", requirePath(MEASUREMENT_NATIVE_MANIFEST), "--target", rustTarget, "--target-dir", target];
  const result = spawnCommand(command, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  });
  const build = { command, args, status: result.status, signal: result.signal, error: result.error ? diagnostic(result.error) : null, stdout: result.stdout, stderr: result.stderr };
  writeJson(results, NATIVE_DRAG.buildDiagnostics, build);
  if (result.status !== 0 || result.error) throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify(build)));
  const executable = requirePath(join(target, rustTarget, "release", NATIVE_DRAG.executableName));
  const sha256 = createHash("sha256").update(readFileSync(executable)).digest("hex");
  const helper = { executable, sha256, rustTarget };
  writeJson(results, NATIVE_DRAG.buildDiagnostics, { ...build, helper });
  return helper;
}
