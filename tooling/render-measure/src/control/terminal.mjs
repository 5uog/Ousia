/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { join } from "node:path";
import { createInterface } from "node:readline";
import messages from "../../../messages/src/catalog.cjs";
import { CONTROL } from "../../config/control.mjs";
import { diagnostic } from "../files.mjs";
import { encodeControlFrame } from "./protocol.mjs";

/** @param {string} execution @param {(text: string) => void} report */
export async function openTerminalControl(execution, report) {
  const endpoint = process.platform === "win32" ? `${CONTROL.windowsPipePrefix}${randomUUID()}` : join(execution, CONTROL.socketFile);
  const token = randomUUID();
  const events = [];
  const sockets = new Set();
  /** @type {import("node:net").Socket | undefined} */
  let authenticated;
  let disposed = false;
  let cancelled = false;

  const record = (event, detail = null) => events.push({ event, timeNs: process.hrtime.bigint().toString(), detail });
  const send = (type, value = undefined) => {
    if (authenticated && !authenticated.destroyed) authenticated.write(encodeControlFrame(type, value));
  };
  const cancel = () => {
    if (disposed || cancelled) return;
    cancelled = true;
    record("cancel-requested");
    send(CONTROL.frames.cancel);
  };

  const server = createServer((socket) => {
    sockets.add(socket);
    const reader = createInterface({ input: socket, terminal: false, crlfDelay: Infinity });
    reader.on("line", (line) => {
      try {
        const frame = JSON.parse(line);
        if (authenticated !== socket) {
          if (authenticated || frame?.type !== CONTROL.frames.hello || frame.value !== token) {
            record("connection-rejected");
            socket.destroy();
            return;
          }
          authenticated = socket;
          record("collector-connected");
          if (cancelled) send(CONTROL.frames.cancel);
          return;
        }
        if (frame?.type !== CONTROL.frames.report || typeof frame.value !== "string") throw new Error(messages.errorText("tooling.render_measure.control_failed"));
        report(frame.value);
      } catch (error) {
        record("control-error", diagnostic(error));
        socket.destroy();
      }
    });
    const socketFailure = (error) => {
      record("control-error", diagnostic(error));
      socket.destroy();
    };
    reader.on("error", socketFailure);
    socket.on("error", socketFailure);
    socket.once("close", () => {
      sockets.delete(socket);
      reader.close();
      if (authenticated === socket) {
        record("collector-disconnected");
      }
    });
  });
  server.listen({ path: endpoint, readableAll: false, writableAll: false });
  await once(server, "listening");
  server.on("error", (error) => {
    record("control-error", diagnostic(error));
    for (const socket of sockets) socket.destroy();
  });
  record("listening");

  return {
    environment: { [CONTROL.endpointEnvironment]: endpoint, [CONTROL.tokenEnvironment]: token },
    events,
    cancel,
    close: async () => {
      disposed = true;
      for (const socket of sockets) socket.destroy();
      await new Promise((resolve) => server.close(resolve));
    }
  };
}
