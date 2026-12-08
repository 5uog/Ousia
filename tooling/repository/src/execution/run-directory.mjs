/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { PROJECT_ROOT } from "../../config/paths.mjs";
import { TOOLING_LOG_ROOT, COMMAND_LOG } from "../../config/logging.mjs";

/** @param {string} label */
export function commandRunLabel(label = COMMAND_LOG.fallbackLabel) {
  return label.replace(COMMAND_LOG.labelPattern, COMMAND_LOG.separator) || COMMAND_LOG.fallbackLabel;
}

/** @param {string} label */
export function commandRunDirectory(label = COMMAND_LOG.fallbackLabel) {
  const timestamp = new Date().toISOString().replace(COMMAND_LOG.timestampPattern, COMMAND_LOG.separator);
  const runId = [timestamp, commandRunLabel(label), process.pid].join(COMMAND_LOG.separator);
  return join(PROJECT_ROOT, TOOLING_LOG_ROOT, runId);
}
