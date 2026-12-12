/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { detectScam, officialReleaseUrl } from "../../tooling/automation/moderation/scam-detect.mjs";
import { guardScams } from "../../tooling/automation/moderation/scam-guard.mjs";
import { official, invalidUrls, detectionCases, moderationEvent } from "./fixtures/moderation.fixture.mjs";
import messages from "../../tooling/shared/messages/catalog.cjs";
import { scamGuardCases as testData } from "./fixtures/scam-guard.fixture.mjs";

test(messages.logText("test.moderation.detection"), () => {
  assert.ok(officialReleaseUrl(official));
  for (const url of invalidUrls) assert.equal(officialReleaseUrl(url), false, url);

  for (const [text, author, expected] of detectionCases) assert.deepEqual(detectScam(text, author), expected);
});

test(messages.logText("test.moderation.events"), async () => {
  const samples = testData.moderationEvents;
  const { environment, event, issue } = moderationEvent;
  const comments = structuredClone(moderationEvent.comments);
  const writes = [];
  let labelExists = false;

  const request = /** @type {typeof fetch} */ (async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin, moderationEvent.apiOrigin);
    assert.equal(init.redirect, moderationEvent.redirect);

    const path = url.pathname;
    const method = init.method;
    if (method === moderationEvent.readMethod) {
      if (path.endsWith(moderationEvent.issuePath)) return Response.json(issue);
      if (path.endsWith(moderationEvent.commentsPath)) return Response.json(comments);
      if (path.endsWith(moderationEvent.labelPath)) return new Response(samples.response, { status: labelExists ? moderationEvent.labelStatus.exists : moderationEvent.labelStatus.missing });
    }

    assert.equal(method, moderationEvent.writeMethod);
    const body = JSON.parse(String(init.body));
    writes.push({ path, body });

    if (path.endsWith(moderationEvent.createLabelPath)) labelExists = true;
    if (path.endsWith(moderationEvent.commentsPath)) comments.push({
      id: moderationEvent.botIdBase + comments.length,
      user: { login: moderationEvent.bot },
      body: body.body
    });

    return Response.json(samples.json());
  });

  const first = await guardScams(event, environment, request);
  assert.deepEqual(first.map(({ id }) => id), moderationEvent.expectedIds);
  assert.equal(writes.length, moderationEvent.expectedWrites);
  assert.deepEqual(writes[moderationEvent.labelWriteIndex].body, moderationEvent.labelBody);
  assert.ok(writes.slice(moderationEvent.noticeWriteStart).every(({ body }) => moderationEvent.excludedNoticeText.every((text) => !body.body.includes(text)) && body.body.includes(moderationEvent.noticeMention)));

  assert.deepEqual(await guardScams(event, environment, request), samples.expectedValue());
  assert.equal(writes.length, moderationEvent.expectedWrites);

  await assert.rejects(() => guardScams({
    ...event,
    repository: { full_name: moderationEvent.wrongRepository }
  }, environment, request));
  await assert.rejects(() => guardScams({
    ...event,
    issue: { number: moderationEvent.invalidIssueNumber }
  }, environment, request));

  const pullRequestEvent = {
    ...event,
    issue: { ...event.issue, pull_request: samples.pullRequest() }
  };
  assert.deepEqual(await guardScams(pullRequestEvent, environment, request), samples.expectedValue());
  assert.equal(writes.length, moderationEvent.expectedWrites);
});
