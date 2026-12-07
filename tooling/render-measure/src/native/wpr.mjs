/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { CAPTURE } from "../../config/contract.mjs";
import { RAW_NATIVE } from "../../config/native-raw.mjs";
import { qpcAnchor } from "../native.mjs";
import { writeJson } from "../files.mjs";
import { runLogged, stamp } from "./command-log.mjs";
import { wprArguments } from "./raw-commands.mjs";

/** @param {string} directory @param {string} [instance] */
export function startWpr(directory, instance = `${RAW_NATIVE.prefix}${randomUUID()}`) {
  mkdirSync(directory, { recursive: true });
  const command = "wpr.exe";
  const output = join(directory, RAW_NATIVE.wprOutput);
  const qpcBefore = qpcAnchor();
  const start = runLogged(directory, "start", command, wprArguments("start", instance));
  const initial = { provider: "WPR GPU", instance, start, qpcBefore, started: stamp(), state: start.status === 0 ? "started" : "failed" };
  writeJson(directory, CAPTURE.status, initial);
  let final;
  return {
    initial,
    stop(reason) {
      if (final) return final;
      if (initial.state !== "started") return initial;
      const status = runLogged(directory, "status", command, wprArguments("status", instance));
      const stop = runLogged(directory, "stop", command, wprArguments("stop", instance, output), RAW_NATIVE.mergeTimeoutMs);
      const cancel = stop.status !== 0 ? runLogged(directory, "cancel", command, wprArguments("cancel", instance)) : null;
      const exists = existsSync(output) && statSync(output).size > 0;
      final = { ...initial, status, stop, cancel, reason, qpcAfter: qpcAnchor(), ended: stamp(), state: stop.status === 0 && exists ? "captured-unverified" : "failed", rawEtl: exists ? RAW_NATIVE.wprOutput : null };
      writeJson(directory, CAPTURE.status, final);
      return final;
    }
  };
}
