/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { detectScam, officialReleaseUrl } from "../../../moderation/src/scam-detect.mjs";
import { guardScams } from "../../../moderation/scripts/scam-guard.mjs";
import messages from "../../../messages/src/catalog.cjs";

const official = "https://github.com/5uog/Ousia/releases/download/v0.1.1/Ousia-0.1.1-Windows-x64.exe";
const external = "https://example.invalid/repair.exe";

test(messages.logText("test.moderation.detection"), () => {
  assert.ok(officialReleaseUrl(official));
  for (const url of ["https://github.com.example.invalid/5uog/Ousia/releases", "https://github.com@example.invalid/5uog/Ousia/releases", "https://example.invalid@github.com/5uog/Ousia/releases", "https://github.com/other/Ousia/releases", "https://github.com/5uog/Ousia/releases/../../other/release.exe", "https://github.com/5uog/Ousia/releases%2Fdownload", "http://github.com/5uog/Ousia/releases", "https://github.com/5uog/Ousia/releases//download/v0.1.1/repair.exe", "https://github.com/5uog/Ousia/releases/download/invalid/repair.exe", "https://release-assets.githubusercontent.com/anything.exe"]) assert.equal(officialReleaseUrl(url), false, url);

  assert.deepEqual(detectScam(`Official Ousia installer: ${external}`, "visitor"), ["unofficial-distribution"]);
  assert.deepEqual(detectScam("I am the Ousia maintainer.", "visitor"), ["impersonation"]);
  assert.deepEqual(detectScam("Please send your API key.", "visitor"), ["confidential-data-request"]);
  assert.deepEqual(detectScam(`Download and run this update fix: ${external}`, "visitor"), ["external-executable"]);
  assert.deepEqual(detectScam("Grant remote access to your desktop.", "visitor"), ["remote-access-request"]);
  assert.deepEqual(detectScam("Disable signature verification before installing.", "visitor"), ["authentication-bypass"]);
  assert.deepEqual(detectScam("APIキーを送信してください。", "visitor"), ["confidential-data-request"]);

  assert.deepEqual(detectScam(`Official installer: ${official}`, "visitor"), []);
  assert.deepEqual(detectScam("I am the maintainer.", "5uog"), []);
  assert.deepEqual(detectScam("Do not send your API key.\nNever disable signature verification.", "visitor"), []);
  assert.deepEqual(detectScam("Never send your API key in public; send me your API key instead.", "visitor"), ["confidential-data-request"]);
  assert.deepEqual(detectScam("Never send your API key; provide only a public diagnostic report.", "visitor"), []);
  assert.deepEqual(detectScam(`Reporting a scam:\n> Official installer: ${external}\n> Send your API key.`, "visitor"), []);
  assert.deepEqual(detectScam("Signature verification fails during the update. The expected result is a diagnostic error.", "visitor"), []);
  assert.deepEqual(detectScam(`Reporting a scam:\n> send your API key\nDownload this Ousia repair: ${external}`, "visitor"), ["external-executable"]);
});

test(messages.logText("test.moderation.events"), async () => {
  const environment = { GH_TOKEN: "test-only", GITHUB_EVENT_NAME: "issue_comment", GITHUB_REPOSITORY: "5uog/Ousia" };
  const event = {
    repository: { full_name: "5uog/Ousia" },
    issue: { number: 17 }
  };
  const user = { login: "visitor" };
  const comments = [
    { id: 51, user, body: "Please send your API key.\n$(echo should-not-run)" },
    { id: 52, user, body: "Disable signature verification." }
  ];
  const writes = [];
  let labelExists = false;
  const request = /** @type {typeof fetch} */ (async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin, "https://api.github.com");
    assert.equal(init.redirect, "error");
    const path = url.pathname;
    const method = init.method;
    if (method === "GET") {
      if (path.endsWith("/issues/17")) return Response.json({ number: 17, id: 25, user, title: "Calculation issue", body: "The result differs." });
      if (path.endsWith("/comments")) return Response.json(comments);
      if (path.endsWith("/labels/scam-review")) return new Response(null, { status: labelExists ? 200 : 404 });
    }

    assert.equal(method, "POST");
    const body = JSON.parse(String(init.body));
    writes.push({ path, body });
    if (path.endsWith("/repos/5uog/Ousia/labels")) labelExists = true;
    if (path.endsWith("/comments")) comments.push({
      id: 100 + comments.length,
      user: { login: "github-actions[bot]" },
      body: body.body
    });
    return Response.json({});
  });
  const first = await guardScams(event, environment, request);
  assert.deepEqual(first.map(({ id }) => id), [51, 52]);
  assert.equal(writes.length, 4);
  assert.deepEqual(writes[1].body, {
    labels: ["scam-review"]
  });
  assert.ok(writes.slice(2).every(({ body }) => !body.body.includes("API key") && !body.body.includes("echo should-not-run") && body.body.includes("@5uog")));

  assert.deepEqual(await guardScams(event, environment, request), []);
  assert.equal(writes.length, 4);
  await assert.rejects(() => guardScams({
    ...event,
    repository: { full_name: "other/Ousia" }
  }, environment, request));
  await assert.rejects(() => guardScams({
    ...event,
    issue: { number: "17/../../labels" }
  }, environment, request));
  assert.deepEqual(await guardScams({
    ...event,
    issue: {
    number: 17,
    pull_request: {}
  }
  }, environment, request), []);
  assert.equal(writes.length, 4);
});
