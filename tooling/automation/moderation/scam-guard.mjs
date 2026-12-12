/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { RELEASE_SOURCE } from "../../shared/repository/config/manifest.mjs";
import { SCAM_GUARD } from "./config/scam.mjs";
import { SCAM_GITHUB } from "./constants/github-api.mjs";
import { detectScam } from "./scam-detect.mjs";
import messages from "../../shared/messages/catalog.cjs";

const repository = `${RELEASE_SOURCE.owner}/${RELEASE_SOURCE.repo}`;
const apiRoot = `${SCAM_GITHUB.repositoryPath}/${repository}`;

/** @param {string} kind @param {number} id */
function marker(kind, id) {
  return `${SCAM_GUARD.markerPrefix}${kind}:${id}${SCAM_GUARD.markerSuffix}`;
}

/** @param {string} token @param {typeof fetch} request */
function github(token, request) {
  /** @param {string} path @param {string} method @param {object} [body] @param {number[]} [accepted] */
  async function call(path, method = SCAM_GITHUB.method.read, body, accepted = []) {
    const response = await request(new URL(`${apiRoot}${path}`, RELEASE_SOURCE.apiOrigin), {
      method,
      redirect: SCAM_GITHUB.redirect,
      signal: AbortSignal.timeout(RELEASE_SOURCE.timeoutMs),
      headers: { Accept: RELEASE_SOURCE.apiAccept, Authorization: `${SCAM_GITHUB.authorizationScheme} ${token}`, [RELEASE_SOURCE.apiVersionHeader]: RELEASE_SOURCE.apiVersion, "Content-Type": SCAM_GITHUB.contentType },
      body: body === undefined ? undefined : JSON.stringify(body)
    });

    if (!response.ok && !accepted.includes(response.status)) throw new Error(messages.errorText("tooling.moderation.github", method, response.status));

    return response;
  }

  /** @param {number} issue */
  async function comments(issue) {
    const entries = [];
    for (let page = RELEASE_SOURCE.initialPage; ; page += 1) {
      const response = await call(`${SCAM_GITHUB.issuesPath}/${issue}${SCAM_GITHUB.commentsPath}?${RELEASE_SOURCE.pageSizeParameter}=${RELEASE_SOURCE.pageSize}&${RELEASE_SOURCE.pageParameter}=${page}`);
      const batch = await response.json();
      if (!Array.isArray(batch)) throw new Error(messages.errorText("tooling.moderation.context"));

      entries.push(...batch);
      if (batch.length < RELEASE_SOURCE.pageSize) return entries;
    }
  }

  async function ensureLabel() {
    const path = `${SCAM_GITHUB.labelsPath}/${encodeURIComponent(SCAM_GUARD.label)}`;
    const existing = await call(path, SCAM_GITHUB.method.read, undefined, [SCAM_GITHUB.status.absent]);
    if (existing.ok) return;

    const created = await call(SCAM_GITHUB.labelsPath, SCAM_GITHUB.method.create, { name: SCAM_GUARD.label, color: SCAM_GUARD.labelColor, description: messages.forLanguage(SCAM_GUARD.publicLanguage).logText("tooling.moderation.label") }, [SCAM_GITHUB.status.unprocessable]);
    if (!created.ok) await call(path);
  }

  return { call, comments, ensureLabel };
}

/** @param {unknown} value */
function positiveId(value) {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

/** @param {any} event @param {NodeJS.ProcessEnv} environment @param {typeof fetch} request */
export async function guardScams(event, environment, request = fetch) {
  const token = environment[SCAM_GUARD.tokenVariable];
  const eventName = environment[SCAM_GUARD.eventVariable];
  if (!token || !SCAM_GUARD.events.includes(eventName ?? "") || environment[SCAM_GUARD.repositoryVariable] !== repository || event?.repository?.full_name !== repository || !positiveId(event?.issue?.number)) throw new Error(messages.errorText("tooling.moderation.context"));
  if (event.issue.pull_request) return [];

  const number = event.issue.number;
  const api = github(token, request);
  const issue = await (await api.call(`${SCAM_GITHUB.issuesPath}/${number}`)).json();
  if (issue.number !== number || !positiveId(issue.id)) throw new Error(messages.errorText("tooling.moderation.context"));
  if (issue.pull_request) return [];

  const comments = await api.comments(number);
  const previous = comments.filter((entry) => entry.user?.login === SCAM_GUARD.bot && typeof entry.body === "string");
  const candidates = [
    { kind: SCAM_GUARD.kind.issue, id: issue.id, user: issue.user, body: `${issue.title ?? ""}\n${issue.body ?? ""}` },
    ...comments.map((entry) => ({ kind: SCAM_GUARD.kind.comment, id: entry.id, user: entry.user, body: entry.body }))
  ];
  const pending = [];

  for (const post of candidates) {
    if (!positiveId(post.id) || typeof post.body !== "string" || typeof post.user?.login !== "string" || post.user.login === SCAM_GUARD.bot) continue;

    const findings = detectScam(post.body, post.user.login);
    if (!findings.length) continue;

    const identity = marker(post.kind, post.id);
    if (!previous.some((entry) => entry.body.split("\n").includes(identity))) pending.push({ ...post, identity, findings });
  }

  if (!pending.length) return [];

  await api.ensureLabel();
  await api.call(`${SCAM_GITHUB.issuesPath}/${number}${SCAM_GITHUB.labelsPath}`, SCAM_GITHUB.method.create, {
    labels: [SCAM_GUARD.label]
  });

  const reviewed = [];
  for (const { id, kind, identity, findings } of pending) {
    const notice = messages.forLanguage(SCAM_GUARD.publicLanguage).logText("tooling.moderation.notice", RELEASE_SOURCE.owner, kind, id);
    await api.call(`${SCAM_GITHUB.issuesPath}/${number}${SCAM_GITHUB.commentsPath}`, SCAM_GITHUB.method.create, { body: `${notice}\n\n${identity}` });
    reviewed.push({ kind, id, findings });
  }

  return reviewed;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const eventPath = process.env[SCAM_GUARD.eventPathVariable];
  if (!eventPath) throw new Error(messages.errorText("tooling.moderation.context"));

  const result = await guardScams(JSON.parse(readFileSync(eventPath, "utf8")), process.env);
  console.log(messages.logText("tooling.moderation.complete", result.length));
}
