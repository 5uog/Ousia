/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const CONTROL = Object.freeze({ endpointEnvironment: "OUSIA_RENDER_MEASURE_CONTROL_ENDPOINT", tokenEnvironment: "OUSIA_RENDER_MEASURE_CONTROL_TOKEN", windowsPipePrefix: "\\\\.\\pipe\\ousia-render-", socketFile: "control.sock", diagnostics: "control.json", output: "terminal-output.txt", frames: Object.freeze({ hello: "hello", input: "input", eof: "eof", cancel: "cancel", failure: "failure", report: "report" }) });
