/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";

export const APPIMAGE_LAUNCHER_ANCHOR = readFileSync(new URL("./appimage/launcher.sh.fragment", import.meta.url), "utf8").trimEnd();
export const APPIMAGE_BUILDER_ANCHOR = readFileSync(new URL("./appimage/builder.js.fragment", import.meta.url), "utf8").trimEnd();
