/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../messages/src/cli-language.mjs";

import { buildCompatibility } from "../../src/rust.mjs";

buildCompatibility(process.argv.includes("--current"));
