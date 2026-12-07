/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const PROJECT_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
export const MANIFEST_PATH = "package.json";
export const DEPENDENCY_DIRECTORY = "node_modules";
export const LOCK_PATH = "package-lock.json";
export const ASSET_PATHS = Object.freeze({ directory: "resources/assets", applicationIcons: "resources/application-icons" });
export const SVG_ASSET_PATH = `${ASSET_PATHS.directory}/svg`;
export const TYPESCRIPT_COMPILER = `${DEPENDENCY_DIRECTORY}/typescript/bin/tsc`;
export const TYPESCRIPT_PROJECTS = Object.freeze(["tsconfig.main.json", "tsconfig.preload.json", "tsconfig.ui.json", "tsconfig.tooling.json"]);
export const QUALITY_LOG_PATH = "quality-gate-logs";
export const QUALITY_REPORT = Object.freeze({ summary: "summary.json", initializationLog: "runner.log", stepLogExtension: ".log", stdoutSuffix: ".stdout", outputBufferBytes: 64 * 1024, fallbackRunLabel: "quality", indentation: 2 });
export const EXPORT_OUTPUT_PATH = "tooling/exporter/output";

export const MEASUREMENT_NATIVE_ROOT = "tooling/render-measure/native";
export const MEASUREMENT_NATIVE_PACKAGE = "ousia-render-drag";
export const MEASUREMENT_NATIVE_MANIFEST = `${MEASUREMENT_NATIVE_ROOT}/Cargo.toml`;

export const TEST_ROOT = "tooling/test";
export const JAVASCRIPT_FIXTURE_ROOT = `${TEST_ROOT}/javascript/fixtures`;
export const SOURCE_ROOTS = Object.freeze(["tooling", "src", "eslint.config.mjs", "vite.config.ts"]);

/** @param {string} label */
export function qualityRunLabel(label = QUALITY_REPORT.fallbackRunLabel) {
  return label.replace(/[^a-z0-9-]/giu, "-") || QUALITY_REPORT.fallbackRunLabel;
}

/** @param {string} label */
export function qualityRunDirectory(label = QUALITY_REPORT.fallbackRunLabel) {
  const runId = `${new Date().toISOString().replace(/[:.]/gu, "-")}-${qualityRunLabel(label)}-${process.pid}`;
  return join(PROJECT_ROOT, QUALITY_LOG_PATH, runId);
}
