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
import { absolute } from "../../repository/src/paths.mjs";
import { AUTOMATION } from "../../render-measure/config/automation.mjs";
import { CAPTURE } from "../../render-measure/config/contract.mjs";
import { inspectBackground } from "../../render-measure/src/automation/background-verification.mjs";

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
    fetch: async () => ({
      blob: async () => new Blob([projected], { type: mime })
    }),
    args: [
      AUTOMATION.bridge,
      variant,
      [...fixture],
      expectedId,
      mime,
      mime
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
