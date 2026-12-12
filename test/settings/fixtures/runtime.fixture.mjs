/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { createRequire } from "node:module";
import { compileFunction } from "node:vm";
import { compileSources } from "../../electron/helpers/compile.mjs";

const root = compileSources(["config", "constants", "helpers", "event-stream", "storage", "app/startup", "app/icons", "app/lifecycle", "app/ipc", "jobs", "ui/client", "preload"]);
const load = createRequire(import.meta.url);

/** @param {string} relative @param {Record<string, unknown>} substitutions */
function injected(relative, substitutions) {
  const filename = join(root, relative);
  const require = createRequire(filename);
  const moduleExports = {};
  compileFunction(readFileSync(filename, "utf8"), ["exports", "require", "__dirname"])(moduleExports, (name) => Object.hasOwn(substitutions, name) ? substitutions[name] : require(name), dirname(filename));

  return /** @type {ReturnType<typeof load>} */ (moduleExports);
}

export { root, load, injected };
