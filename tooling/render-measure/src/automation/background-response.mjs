/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { CDP, DOM } from "../../config/contract.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { diagnostic } from "../files.mjs";

/**
 * @typedef {{ requestId: string, type?: string, request?: { url: string }, response?: { url: string, mimeType: string, status: number }, errorText?: string }} BackgroundNetworkMessage
 * @typedef {(event: unknown, method: string, params: BackgroundNetworkMessage) => void} BackgroundMessageListener
 * @typedef {object} BackgroundResponseDebugger
 * @property {() => boolean} isAttached
 * @property {() => void} attach
 * @property {() => void} detach
 * @property {(method: string, params?: { requestId: string }) => Promise<{ base64Encoded?: boolean, body?: string }>} sendCommand
 * @property {(event: "message", listener: BackgroundMessageListener) => void} on
 * @property {(event: "message", listener: BackgroundMessageListener) => void} removeListener
 */

/** @param {{ debugger: BackgroundResponseDebugger, isDestroyed: () => boolean }} contents */
export async function observeBackgroundResponses(contents) {
  const client = contents.debugger;
  const responses = new Map();
  let enabled = false, attached = false, closed = false;

  /** @type {BackgroundMessageListener} */
  const onMessage = (_event, method, params) => {
    if (method === CDP.networkRequest && params.type === CDP.imageResource && params.request.url.startsWith(DOM.blobPrefix)) {
      responses.set(params.requestId, { url: params.request.url, state: "requested" });
    } else if (method === CDP.networkResponse && params.type === CDP.imageResource && params.response.url.startsWith(DOM.blobPrefix)) {
      responses.set(params.requestId, { url: params.response.url, type: params.response.mimeType, status: params.response.status, state: "loading" });
    } else if (method === CDP.networkFinished || method === CDP.networkFailed) {
      const response = responses.get(params.requestId);
      if (response) {
        response.state = method === CDP.networkFinished ? "finished" : "failed";
        if (method === CDP.networkFailed) response.error = params.errorText;
      }
    }
  };

  const close = async () => {
    if (closed) return;
    closed = true;
    client.removeListener("message", onMessage);
    try {
      if (enabled && !contents.isDestroyed() && client.isAttached()) await client.sendCommand(CDP.networkDisable);
    } finally {
      if (attached && !contents.isDestroyed() && client.isAttached()) client.detach();
      responses.clear();
    }
  };

  try {
    if (client.isAttached()) throw new Error(messages.errorText("tooling.render_measure.invalid", "background debugger ownership"));
    client.attach();
    attached = true;
    client.on("message", onMessage);
    await client.sendCommand(CDP.networkEnable);
    enabled = true;
  } catch (error) {
    await close();
    throw error;
  }

  const candidates = (url) => [...responses.entries()].filter(([, response]) => response.url === url);
  return {
    evidence(url) {
      return candidates(url).map(([requestId, response]) => ({ requestId, ...response }));
    },
    async read(url) {
      const completed = candidates(url).find(([, response]) => response.state === "finished" && response.status === CDP.successStatus);
      if (!completed) return null;
      const [requestId, response] = completed;
      let result;
      try {
        result = await client.sendCommand(CDP.networkBody, { requestId });
      } catch (error) {
        throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify({ requestId, ...response, diagnostic: diagnostic(error) })), { cause: error });
      }
      if (result.base64Encoded !== true || typeof result.body !== "string" || !result.body.length) throw new Error(messages.errorText("tooling.render_measure.invalid", JSON.stringify({ requestId, ...response, base64Encoded: result.base64Encoded })));
      return { url, requestId, type: response.type, bytes: Buffer.from(result.body, "base64") };
    },
    close
  };
}
