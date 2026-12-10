/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { electronExecutable } from "../../../build/src/desktop/electron.mjs";
import { distribution } from "../../../build/src/distribution/distribution.mjs";
import { nativeExecutable } from "../../../build/src/rust.mjs";
import { WORKER_LAYOUT } from "../../../build/config/paths.mjs";
import { collectFiles } from "../../../repository/src/filesystem/files.mjs";
import { displayProjectPath, requirePath } from "../../../repository/src/filesystem/paths.mjs";
import { run } from "../../../repository/src/execution/process.mjs";
import { NATIVE_LIBRARIES } from "../../config/validation.mjs";
import messages from "../../../messages/src/catalog.cjs";

/** @param {string} mode */
export function verifyRuntime(mode) {
  const target = distribution();
  let executables;

  if (mode === "development") {
    const libraries = collectFiles([NATIVE_LIBRARIES.directory], file => NATIVE_LIBRARIES.pattern.test(file));

    if (!libraries.length) throw new Error(messages.errorText("tooling.requirement", NATIVE_LIBRARIES.directory));

    executables = [electronExecutable(), nativeExecutable(WORKER_LAYOUT.compatibilityExecutable), ...libraries];
  } else if (mode === "packaged") {
    executables = [target.executable, target.worker];
  } else throw new Error(messages.errorText("tooling.invalid", mode));

  for (const executable of executables) {
    const file = requirePath(executable);
    const result = run(NATIVE_LIBRARIES.command, [file], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
      env: { ...process.env, LC_ALL: "C" }
    });

    process.stdout.write(`${displayProjectPath(file)}\n${result.stdout}`);

    if (NATIVE_LIBRARIES.unresolved.test(result.stdout)) throw new Error(messages.errorText("tooling.invalid", displayProjectPath(file)));
  }
}
