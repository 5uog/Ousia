/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { verifyRuntime } from "../../src/javascript/native-libraries.mjs";

const [mode] = process.argv.slice(2);

verifyRuntime(mode);
