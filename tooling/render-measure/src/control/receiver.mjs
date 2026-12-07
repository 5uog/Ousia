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
  /** @type {string[]} */
  const queue = [];
  /** @type {((value: string | undefined) => void) | undefined} */
  let pending;
  let ended = false;
  let disposed = false;
  /** @type {Error | undefined} */
  let failure;

  const end = () => {
    ended = true;
    const resolve = pending;
    pending = undefined;
    resolve?.(undefined);
  };
  const stop = () => {
    queue.length = 0;
    end();
  };
  const fail = (error) => {
    if (disposed || failure || abort.signal.aborted) return;
    failure = error instanceof Error ? error : new Error(messages.errorText("tooling.render_measure.control_failed"));
    abort.abort(failure);
    stop();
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
      else if (frame?.type === frames.failure) fail(new Error(messages.errorText("tooling.render_measure.terminal_failed")));
      else if (frame?.type === frames.eof) end();
      else if (!ended && frame?.type === frames.input && typeof frame.value === "string") {
        if (pending) {
          const resolve = pending;
          pending = undefined;
          resolve(frame.value);
        } else queue.push(frame.value);
      } else throw new Error(messages.errorText("tooling.render_measure.control_failed"));
    } catch (error) {
      fail(error);
    }
  });
  abort.signal.addEventListener("abort", stop, { once: true });
  if (abort.signal.aborted) stop();

  return {
    /** @returns {Promise<string | undefined>} */
    next: () => {
      if (queue.length) return Promise.resolve(queue.shift());
      if (ended) return Promise.resolve(undefined);
      return new Promise((resolve) => {
        pending = resolve;
      });
    },
    report: (text) => {
      if (!disposed && !socket.destroyed) send(frames.report, text);
    },
    get failure() {
      return failure;
    },
    close: async () => {
      disposed = true;
      abort.signal.removeEventListener("abort", stop);
      stop();
      reader.close();
      if (socket.destroyed) return;
      await new Promise((resolve) => {
        socket.once("close", resolve);
        socket.end(() => socket.destroy());
      });
    }
  };
}
