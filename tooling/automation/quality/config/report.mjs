/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { COMMAND_LOG } from "../../../shared/repository/config/logging.mjs";

export const QUALITY_REPORT = Object.freeze({ summary: "summary.json", initializationLog: `runner${COMMAND_LOG.extension}`, stdoutSuffix: ".stdout", outputBufferBytes: 64 * 1024, indentation: 2 });
