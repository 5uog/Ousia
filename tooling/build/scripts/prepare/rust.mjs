/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../messages/src/cli-language.mjs";

import { buildCompatibility, buildWorker } from "../../src/native/rust.mjs";

buildCompatibility();
buildWorker();
