/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const SCAM_GITHUB = Object.freeze({
  repositoryPath: "/repos",
  issuesPath: "/issues",
  commentsPath: "/comments",
  labelsPath: "/labels",

  method: { read: "GET", create: "POST" },
  status: { absent: 404, unprocessable: 422 },
  redirect: "error",
  contentType: "application/json",
  authorizationScheme: "Bearer"
});
