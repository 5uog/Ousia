/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

const privateKey = /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/u;
const serviceToken = /(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|sk-(?:proj-)?[A-Za-z0-9_-]{32,}|AKIA[A-Z0-9]{16})/u;
const credentialAssignment = /(?:^|[\s{,])(?:["']?)(?:api[_-]?key|api[_-]?secret|access[_-]?token|client[_-]?secret|password)(?:["']?)\s*[:=]\s*["'][^"'\r\n]{16,}["']/imu;

export function containsSecret(text) {
  return privateKey.test(text) || serviceToken.test(text) || credentialAssignment.test(text);
}
