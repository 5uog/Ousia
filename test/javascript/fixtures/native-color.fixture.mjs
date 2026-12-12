/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { styleText } from "node:util";

const [text] = process.argv.slice(2);
process.stdout.write(`${styleText("magenta", text)}\n`);
