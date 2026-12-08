/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createConnection } from "node:net";
import { createInterface } from "node:readline";
import messages from "../../../messages/src/catalog.cjs";
import { CONTROL } from "../../config/control.mjs";
import { encodeControlFrame } from "./protocol.mjs";

/** @param {string} endpoint @param {string} token @param {AbortController} abort */
export function openCollectorControl(endpoint, token, abort) {
  const { frames } = CONTROL;
  if (!endpoint || !token) throw new Error(messages.errorText("tooling.render_measure.control_failed"));

  const socket = createConnection({ path: endpoint });
  const reader = createInterface({ input: socket, terminal: false, crlfDelay: Infinity });
  let disposed = false;
  /** @type {Error | undefined} */
  let failure;

  const fail = (error) => {
    if (disposed || failure || abort.signal.aborted) return;
    failure = error instanceof Error ? error : new Error(messages.errorText("tooling.render_measure.control_failed"));
    abort.abort(failure);
  };
  const send = (type, value) => socket.write(encodeControlFrame(type, value));
  socket.on("error", fail);
  socket.once("close", () => fail(new Error(messages.errorText("tooling.render_measure.control_failed"))));
  reader.on("error", fail);
  send(frames.hello, token);
  reader.on("line", (line) => {
    if (abort.signal.aborted) return;
    try {
      const frame = JSON.parse(line);
      if (frame?.type === frames.cancel) abort.abort();
      else throw new Error(messages.errorText("tooling.render_measure.control_failed"));
    } catch (error) {
      fail(error);
    }
  });
  return {
    report: (text) => {
      if (!disposed && !socket.destroyed) send(frames.report, text);
    },
    get failure() {
      return failure;
    },
    close: async () => {
      disposed = true;
        reader.close();
      if (socket.destroyed) return;
      await new Promise((resolve) => {
        socket.once("close", resolve);
        socket.end(() => socket.destroy());
      });
    }
  };
}
