/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const DIAGNOSTIC_POLICY = Object.freeze({
  exceptions: ["Error", "TypeError", "RangeError", "SyntaxError", "ReferenceError", "AggregateError"],
  consoleMethods: ["log", "error", "warn", "info", "debug", "trace"],
  presentationAttributes: ["title", "aria-label", "aria-description", "aria-valuetext", "alt", "placeholder", "label"],
  productIdentifier: /^(?:diagnostic|error|log|ui)\.[a-z0-9_]+(?:\.[a-z0-9_]+)*$/u,
  assertMessageIndex: { ok: 1, equal: 2, strictEqual: 2, notEqual: 2, notStrictEqual: 2, deepEqual: 2, deepStrictEqual: 2, notDeepEqual: 2, notDeepStrictEqual: 2, match: 2, doesNotMatch: 2, throws: 2, rejects: 2, doesNotThrow: 2, doesNotReject: 2, fail: 0 },
  catalogueCalls: {
    errorText: { kind: "errors", index: 0 },
    logText: { kind: "logs", index: 0 },
    verified: { kind: "logs", index: 0 },
    assertPng: { kind: "errors", index: 1 },
    exportIssue: { kind: "errors", index: 0 }
  }
});
