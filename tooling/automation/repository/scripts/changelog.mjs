/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../shared/messages/cli-language.mjs";

import { CHANGELOG } from "../config/changelog.mjs";
import { PROJECT_ROOT } from "../../../shared/project/config/paths.mjs";
import { reconcileChangelog } from "../changelog.mjs";
import { verified } from "../../../shared/messages/report.mjs";
import messages from "../../../shared/messages/catalog.cjs";

const [mode, ...extra] = process.argv.slice(2);
if (extra.length || (mode !== CHANGELOG.sync && mode !== CHANGELOG.check)) throw new Error(messages.errorText("tooling.invalid", process.argv.slice(2).join(" ")));

reconcileChangelog(PROJECT_ROOT, mode === CHANGELOG.check);

if (mode === CHANGELOG.check) verified("tooling.verify.changelog");
else console.log(messages.logText("tooling.changelog.synced", CHANGELOG.path));
