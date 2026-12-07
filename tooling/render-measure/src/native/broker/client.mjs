/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { basename, join } from "node:path";
import { BROKER } from "../../../config/native-broker.mjs";
import messages from "../../../../messages/src/catalog.cjs";
import { awaitMessage, requestName, responseName, writeAtomic } from "./protocol.mjs";

/** @param {string} execution */
export function openBroker(execution) {
  if (process.platform !== "win32") return null;
  const directory = join(execution, BROKER.directory);
  let sequence = 0;
  const request = async (operation, fields) => {
    const index = ++sequence;
    writeAtomic(directory, requestName(index), { sequence: index, operation, ...fields });
    const response = await awaitMessage(directory, responseName(index), BROKER.commandTimeoutMs);
    if (response.sequence !== index || response.state !== "ok") throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify(response)));
    return response.value;
  };
  return {
    async start(directory, pids) {
      const scenario = basename(directory);
      const initial = await request(BROKER.requests.start, { scenario, pids });
      return {
        initial,
        stop: () => request(BROKER.requests.stop, { scenario })
      };
    }
  };
}
