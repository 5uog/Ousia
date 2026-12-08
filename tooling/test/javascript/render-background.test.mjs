/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import { EventEmitter } from "node:events";
import messages from "../../messages/src/catalog.cjs";
import { absolute } from "../../repository/src/paths.mjs";
import { AUTOMATION } from "../../render-measure/config/automation.mjs";
import { CAPTURE, CDP } from "../../render-measure/config/contract.mjs";
import { inspectBackground, projectedBackgroundAsset, verifyBackground } from "../../render-measure/src/automation/background-verification.mjs";
import { observeBackgroundResponses } from "../../render-measure/src/automation/background-response.mjs";

const fixture = readFileSync(absolute(join(CAPTURE.fixtures, AUTOMATION.backgroundFiles.gif)));
const mime = AUTOMATION.fixtureMime.gif;
const id = "fixture-id";

function inspect({ stored, projected, expectedId = id, variant = "gif" }) {
  const api = {
    async readThemeBackground() {
      return { ok: true, value: stored === null ? null : { id, byteLength: stored.byteLength } };
    },
    async readThemeBackgroundChunk({ offset }) {
      const next = stored.subarray(offset, offset + 17);
      return { ok: true, value: Uint8Array.from(next).buffer };
    }
  };
  const globals = {
    window: { [AUTOMATION.bridge]: api },
    document: {
      body: {}
    },
    getComputedStyle: () => ({ backgroundImage: projected === null ? "none" : 'url("blob:fixture")' }),
    crypto: webcrypto,
    Uint8Array,
    ArrayBuffer,
    Blob,
    fetch: () => {
      throw new Error(messages.errorText("tooling.render_measure.unavailable", "CSP"));
    },
    args: [
      AUTOMATION.bridge,
      variant,
      [...fixture],
      expectedId,
      mime,
      mime,
      projected === null ? null : {
        css: 'url("blob:fixture")',
        type: mime,
        bytes: [...projected]
      }
    ]
  };
  return runInNewContext(`(${inspectBackground.toString()})(...args)`, globals);
}

test("background verification checks the saved GIF payload and projected bytes", async () => {
  const stored = Buffer.concat([Buffer.from("fixture-header"), fixture]);
  const valid = await inspect({ stored, projected: fixture });
  assert.equal(valid.state, "verified");
  assert.equal(valid.fixtureSha256, valid.renderedSha256);
  const changed = Buffer.from(fixture);
  changed[changed.length - 1] ^= 1;
  assert.equal((await inspect({ stored, projected: changed })).state, "mismatch");
  assert.equal((await inspect({ stored: Buffer.concat([Buffer.from("fixture-header"), changed]), projected: fixture })).state, "mismatch");
  assert.equal((await inspect({ stored, projected: fixture, expectedId: "other" })).state, "invalid-asset");
});

test("background removal requires both persisted and projected absence", async () => {
  assert.equal((await inspect({ variant: "none", stored: null, projected: null, expectedId: null })).state, "verified");
  assert.equal((await inspect({ variant: "none", stored: fixture, projected: null, expectedId: null })).state, "mismatch");
  assert.equal((await inspect({ variant: "none", stored: null, projected: fixture, expectedId: null })).state, "mismatch");
});

function debuggerFixture({ failEnable = false, initiallyAttached = false, failDisable = false } = {}) {
  let attached = initiallyAttached;
  const calls = [];
  const client = Object.assign(new EventEmitter(), {
    isAttached: () => attached,
    attach: () => {
      attached = true;
    },
    detach: () => {
      attached = false;
    },
    async sendCommand(command, params) {
      calls.push({ command, params });
      if (command === CDP.networkEnable && failEnable || command === CDP.networkDisable && failDisable) throw new Error(command);
      return command === CDP.networkBody ? { base64Encoded: true, body: fixture.toString("base64") } : {};
    }
  });
  return {
    contents: {
      debugger: client,
      isDestroyed: () => false
    },
    client,
    calls
  };
}

/** @param {EventEmitter} client @param {string} requestId @param {string} url @param {string} [type] */
function response(client, requestId, url, type = CDP.imageResource) {
  client.emit("message", {}, CDP.networkResponse, {
    requestId,
    type,
    response: { url, mimeType: mime, status: CDP.successStatus }
  });
}

test("only the completed image response for the actual projected URL supplies its bytes", async () => {
  const { contents, client, calls } = debuggerFixture();
  const observer = await observeBackgroundResponses(contents);
  try {
    response(client, "draft", "blob:draft");
    response(client, "projected", "blob:projected");
    response(client, "other", "blob:projected", "Fetch");
    client.emit("message", {}, CDP.networkFinished, { requestId: "draft" });
    client.emit("message", {}, CDP.networkFinished, { requestId: "other" });
    assert.equal(await observer.read("blob:projected"), null);
    client.emit("message", {}, CDP.networkFinished, { requestId: "projected" });
    const result = await observer.read("blob:projected");
    assert.deepEqual(result.bytes, fixture);
    assert.equal(result.type, mime);
    assert.equal(result.requestId, "projected");
    client.emit("message", {}, CDP.networkRequest, {
      requestId: "blocked",
      type: CDP.imageResource,
      request: { url: "blob:blocked" }
    });
    client.emit("message", {}, CDP.networkFailed, { requestId: "blocked", errorText: "net::ERR_FAILED" });
    assert.equal(await observer.read("blob:blocked"), null);
    assert.deepEqual(observer.evidence("blob:blocked"), [
      { requestId: "blocked", url: "blob:blocked", state: "failed", error: "net::ERR_FAILED" }
    ]);
    assert.deepEqual(calls.at(-1), {
      command: CDP.networkBody,
      params: { requestId: "projected" }
    });
  } finally {
    await observer.close();
  }
  assert.equal(client.listenerCount("message"), 0);
  assert.equal(client.isAttached(), false);
  assert.equal(calls.at(-1).command, CDP.networkDisable);
});

test("background response observer releases only its own debugger on failures", async () => {
  const failed = debuggerFixture({ failEnable: true });
  await assert.rejects(observeBackgroundResponses(failed.contents));
  assert.equal(failed.client.isAttached(), false);
  assert.equal(failed.client.listenerCount("message"), 0);
  const existing = debuggerFixture({ initiallyAttached: true });
  await assert.rejects(observeBackgroundResponses(existing.contents));
  assert.equal(existing.client.isAttached(), true);
  const stopping = debuggerFixture({ failDisable: true });
  const observer = await observeBackgroundResponses(stopping.contents);
  await assert.rejects(observer.close());
  assert.equal(stopping.client.isAttached(), false);
  assert.equal(stopping.client.listenerCount("message"), 0);
});

test("verified asset metadata is reused only for the same projected URL and saved bytes", async () => {
  const css = 'url("blob:fixture")';
  const stored = Buffer.concat([Buffer.from("fixture-header"), fixture]);
  let source = stored, reads = 0;
  const api = {
    async readThemeBackground() {
      return {
        ok: true,
        value: { id, byteLength: source.byteLength }
      };
    },
    async readThemeBackgroundChunk({ offset }) {
      return { ok: true, value: Uint8Array.from(source.subarray(offset)).buffer };
    }
  };
  const contents = {
    async executeJavaScript(expression) {
      return runInNewContext(expression, {
        window: { [AUTOMATION.bridge]: api },
        document: {
          body: {}
        },
        getComputedStyle: () => ({ backgroundImage: css }),
        crypto: webcrypto,
        Uint8Array,
        ArrayBuffer,
        Blob
      });
    }
  };
  const observer = {
    async read() {
      reads += 1;
      return { url: "blob:fixture", requestId: "projected", type: mime, bytes: Buffer.from(fixture) };
    },
    evidence() {
      return [];
    },
    async close() {}
  };
  const first = await verifyBackground(contents, "gif", id, css, observer);
  assert.equal(first.state, "verified");
  assert.equal(reads, 1);
  assert.deepEqual(projectedBackgroundAsset(contents, css), { sha256: first.renderedSha256, type: mime, bytes: fixture.length });
  assert.equal((await verifyBackground(contents, "gif", id, css, observer)).state, "verified");
  assert.equal(reads, 1);
  assert.deepEqual(projectedBackgroundAsset(contents, 'url("blob:changed")'), { state: "unverified-projection" });
  source = Buffer.from(stored);
  source[source.length - 1] ^= 1;
  assert.equal((await verifyBackground(contents, "gif", id, css, observer)).state, "changed-verified-asset");
  assert.deepEqual(projectedBackgroundAsset(contents, css), { state: "unverified-projection" });
});
