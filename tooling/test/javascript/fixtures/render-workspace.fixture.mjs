/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { withWorkspaceLock } from "../../../render-measure/src/workspace.mjs";

await withWorkspaceLock(process.argv[2], () => new Promise((resolve) => {
  process.once("disconnect", resolve);
  process.send(process.pid);
}));
