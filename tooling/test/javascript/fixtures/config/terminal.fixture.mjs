/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createRequire } from "node:module";

export const ansi = Object.freeze({ success: "\u001b[32m", failure: "\u001b[31m", warning: "\u001b[33m", information: "\u001b[36m", reset: "\u001b[0m" });
export const plain = { output: false, diagnostic: false };
export const colored = { output: true, diagnostic: true };

const require = createRequire(import.meta.url);
const nativeColorText = "native output";

export const nativeColor = Object.freeze({ text: nativeColorText, expected: "\u001b[35mnative output\u001b[39m", command: Object.freeze([require.resolve("../native-color.fixture.mjs"), nativeColorText]), argument: "native-color" });

export const externalColors = Object.freeze([
  ["\u2713 built in 1.06s", "success"],
  ["  • signing skipped  path=dist/Ousia.exe reason=no code signing certificate configured", "warning"],
  ["  • duplicate dependency references  dependencies=[]", "warning"],
  ["  • installer copy for electron-updater's differential download cache is skipped, so an app that sets updateConfigPath elsewhere will download updates in full", "warning"],
  ["  • building        target=MSI arch=x64 file=dist/Ousia.msi", "information"],
  ["vite v7.3.8 building client environment for production...", "information"],
  ["transforming...", "information"],
  ["\u2139 pass 2", "success"],
  ["\u2139 fail 1", "failure"],
  ["\u2139 fail 0", null],
  ["\u2139 skipped 1", "warning"],
  ["found 0 vulnerabilities", "success"],
  ["found 2 vulnerabilities", "warning"],
  ["npm error fixture", "failure"],
  ["warning: fixture", "warning"],
  ["ordinary diagnostic detail", null]
]);
