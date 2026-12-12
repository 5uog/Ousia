/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { fileURLToPath } from "node:url";

export const PROJECT_ROOT = fileURLToPath(new URL("../../../", import.meta.url));
export const MANIFEST_PATH = "package.json";
export const DEPENDENCY_DIRECTORY = "node_modules";
export const LOCK_PATH = "package-lock.json";
export const ASSET_PATHS = Object.freeze({ directory: "resources/assets", applicationIcons: "resources/application-icons" });
export const SVG_ASSET_PATH = `${ASSET_PATHS.directory}/svg`;
export const TYPESCRIPT_COMPILER = `${DEPENDENCY_DIRECTORY}/typescript/bin/tsc`;
export const TYPESCRIPT_PROJECTS = Object.freeze(["tsconfig.main.json", "tsconfig.preload.json", "tsconfig.ui.json", "tsconfig.tooling.json"]);
export const EXPORT_OUTPUT_PATH = "tooling/exporter/output";

export const TEST_ROOT = "test";
export const DOCKER_TEST_ROOT = `${TEST_ROOT}/docker`;
export const DOCKER_TEST_FIXTURE_ROOT = `${DOCKER_TEST_ROOT}/fixtures`;
export const DOCKER_TEST_MOCK_ROOT = `${DOCKER_TEST_ROOT}/mocks`;
export const JAVASCRIPT_FIXTURE_ROOT = `${TEST_ROOT}/javascript/fixtures`;
export const JAVASCRIPT_HELPER_ROOT = `${TEST_ROOT}/javascript/helpers`;
export const JAVASCRIPT_MOCK_ROOT = `${TEST_ROOT}/javascript/mocks`;
export const NATIVE_TEST_ROOT = `${TEST_ROOT}/native`;
export const NATIVE_FIXTURE_ROOT = `${NATIVE_TEST_ROOT}/fixtures`;
export const NATIVE_SOURCE_ROOTS = Object.freeze(["engine", NATIVE_TEST_ROOT]);
export const SOURCE_ROOTS = Object.freeze(["tooling", TEST_ROOT, "src", "eslint.config.mjs"]);
