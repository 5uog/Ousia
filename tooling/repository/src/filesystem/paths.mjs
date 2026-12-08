/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { PROJECT_ROOT } from "../../config/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";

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
