/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const BROKER = Object.freeze({
  directory: "native-broker",
  script: "tooling/render-measure/scripts/native.mjs",
  argument: "--native-broker",
  ready: "ready.json",
  shutdown: "shutdown",
  stopped: "stopped.json",
  diagnostics: "native-broker.json",
  requestPrefix: "request-",
  responsePrefix: "response-",
  jsonSuffix: ".json",
  pollMs: 100,
  startupTimeoutMs: 30000,
  commandTimeoutMs: 240000,
  requests: { start: "start", stop: "stop" },
  rawConditions: ["dark-ja-none-programmatic-resize", "dark-ja-none-native-resize-right", "dark-ja-png-native-resize-right", "dark-ja-png-native-resize-bottom", "dark-ja-png-native-resize-bottom-right", "dark-ja-gif-native-resize-right", "dark-ja-gif-native-resize-bottom-right", "dark-ja-png-scroll"]
});
