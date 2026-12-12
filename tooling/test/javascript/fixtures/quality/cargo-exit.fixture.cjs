/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

const { appendFileSync } = require("node:fs");

const [marker, status, content] = process.argv.slice(2);
appendFileSync(marker, content);
process.exit(Number(status));
