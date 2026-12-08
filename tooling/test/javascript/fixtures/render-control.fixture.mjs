/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { once } from "node:events";
import { CONTROL } from "../../../render-measure/config/control.mjs";
import { openCollectorControl } from "../../../render-measure/src/control/receiver.mjs";

const abort = new AbortController();
const control = openCollectorControl(process.env[CONTROL.endpointEnvironment], process.env[CONTROL.tokenEnvironment], abort);
try {
  control.report("startup");
  if (!abort.signal.aborted) await once(abort.signal, "abort");
  control.report(JSON.stringify({ aborted: abort.signal.aborted, failed: Boolean(control.failure) }));
} finally {
  await control.close();
}
