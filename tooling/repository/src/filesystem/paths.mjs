/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
import { PROJECT_ROOT } from "../../config/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";

/** @param {string} relativePath */
export function toPosix(relativePath) {
  return relativePath.split(sep).join("/");
}

/** @param {string} filePath */
export function relativeToProject(filePath) {
  return toPosix(relative(PROJECT_ROOT, filePath));
}

export function absolute(path) {
  return resolve(PROJECT_ROOT, path);
}

export function requirePath(path) {
  const target = absolute(path);

  if (!existsSync(target)) {
    throw new Error(messages.errorText("tooling.requirement", path));
  }

  return target;
}
