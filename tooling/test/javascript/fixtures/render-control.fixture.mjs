/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { CONTROL } from "../../../render-measure/config/control.mjs";
import { openCollectorControl } from "../../../render-measure/src/control/receiver.mjs";

const abort = new AbortController();
const control = openCollectorControl(process.env[CONTROL.endpointEnvironment], process.env[CONTROL.tokenEnvironment], abort);
try {
  control.report("startup");
  const input = [];
  for (;;) {
    const line = await control.next();
    if (line === undefined) break;
    input.push(line);
  }
  control.report(JSON.stringify({ input, aborted: abort.signal.aborted, failed: Boolean(control.failure) }));
} finally {
  await control.close();
}
