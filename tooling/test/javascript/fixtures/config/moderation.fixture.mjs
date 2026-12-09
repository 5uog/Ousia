/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const official = "https://github.com/5uog/Ousia/releases/download/v0.1.1/Ousia-0.1.1-Windows-x64.exe";
const external = "https://example.invalid/repair.exe";

export const invalidUrls = Object.freeze(["https://github.com.example.invalid/5uog/Ousia/releases", "https://github.com@example.invalid/5uog/Ousia/releases", "https://example.invalid@github.com/5uog/Ousia/releases", "https://github.com/other/Ousia/releases", "https://github.com/5uog/Ousia/releases/../../other/release.exe", "https://github.com/5uog/Ousia/releases%2Fdownload", "http://github.com/5uog/Ousia/releases", "https://github.com/5uog/Ousia/releases//download/v0.1.1/repair.exe", "https://github.com/5uog/Ousia/releases/download/invalid/repair.exe", "https://release-assets.githubusercontent.com/anything.exe"]);

/** @type {readonly [string, string, string[]][]} */
export const detectionCases = Object.freeze([
  [
    `Official Ousia installer: ${external}`,
    "visitor",
    ["unofficial-distribution"]
  ],
  [
    "I am the Ousia maintainer.",
    "visitor",
    ["impersonation"]
  ],
  [
    "Please send your API key.",
    "visitor",
    ["confidential-data-request"]
  ],
  [
    `Download and run this update fix: ${external}`,
    "visitor",
    ["external-executable"]
  ],
  [
    "Grant remote access to your desktop.",
    "visitor",
    ["remote-access-request"]
  ],
  [
    "Disable signature verification before installing.",
    "visitor",
    ["authentication-bypass"]
  ],
  [
    "APIキーを送信してください。",
    "visitor",
    ["confidential-data-request"]
  ],
  [
    `Official installer: ${official}`,
    "visitor",
    []
  ],
  [
    "I am the maintainer.",
    "5uog",
    []
  ],
  [
    "Do not send your API key.\nNever disable signature verification.",
    "visitor",
    []
  ],
  [
    "Never send your API key in public; send me your API key instead.",
    "visitor",
    ["confidential-data-request"]
  ],
  [
    "Never send your API key; provide only a public diagnostic report.",
    "visitor",
    []
  ],
  [
    `Reporting a scam:\n> Official installer: ${external}\n> Send your API key.`,
    "visitor",
    []
  ],
  [
    "Signature verification fails during the update. The expected result is a diagnostic error.",
    "visitor",
    []
  ],
  [
    `Reporting a scam:\n> send your API key\nDownload this Ousia repair: ${external}`,
    "visitor",
    ["external-executable"]
  ]
]);

export const moderationEvent = Object.freeze({
  environment: { GH_TOKEN: "test-only", GITHUB_EVENT_NAME: "issue_comment", GITHUB_REPOSITORY: "5uog/Ousia" },
  event: {
    repository: { full_name: "5uog/Ousia" },
    issue: { number: 17 }
  },
  issue: {
    number: 17,
    id: 25,
    user: { login: "visitor" },
    title: "Calculation issue",
    body: "The result differs."
  },
  comments: [
    {
      id: 51,
      user: { login: "visitor" },
      body: "Please send your API key.\n$(echo should-not-run)"
    },
    {
      id: 52,
      user: { login: "visitor" },
      body: "Disable signature verification."
    }
  ],

  apiOrigin: "https://api.github.com",
  redirect: "error",
  readMethod: "GET",
  writeMethod: "POST",
  issuePath: "/issues/17",
  commentsPath: "/comments",
  labelPath: "/labels/scam-review",
  createLabelPath: "/repos/5uog/Ousia/labels",
  labelStatus: { exists: 200, missing: 404 },
  bot: "github-actions[bot]",
  botIdBase: 100,

  expectedIds: [51, 52],
  expectedWrites: 4,
  labelWriteIndex: 1,
  noticeWriteStart: 2,
  labelBody: {
    labels: ["scam-review"]
  },
  excludedNoticeText: ["API key", "echo should-not-run"],
  noticeMention: "@5uog",
  wrongRepository: "other/Ousia",
  invalidIssueNumber: "17/../../labels"
});
