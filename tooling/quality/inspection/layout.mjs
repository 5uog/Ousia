/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { extname } from "node:path";
import { TEST_ROOT, DOCKER_TEST_ROOT, DOCKER_TEST_FIXTURE_ROOT, DOCKER_TEST_MOCK_ROOT, JAVASCRIPT_FIXTURE_ROOT, JAVASCRIPT_HELPER_ROOT, JAVASCRIPT_MOCK_ROOT, NATIVE_FIXTURE_ROOT } from "../../repository/config/paths.mjs";
import { DOCKER_TEST_FIXTURE_PATTERN, DOCKER_TEST_MOCK_PATTERN, DIRECTORY_DATA_PATTERN, DIRECTORY_SOURCE_LANGUAGES, TEST_SOURCE_PATTERN, TEST_FIXTURE_PATTERN, TEST_MOCK_PATTERN, NATIVE_TEST_FIXTURE_PATTERN, PYTHON_TEST_FIXTURE_ROOT, PYTHON_TEST_HELPER_ROOT, PYTHON_TEST_MODULE_PATTERN, LEGACY_PYTHON_FIXTURE_PATTERN } from "../config/repository.mjs";

/** @param {readonly string[]} files */
export function directoryLayoutError(files) {
  if (files.some((file) => DIRECTORY_DATA_PATTERN.test(file)) && !files.every((file) => DIRECTORY_DATA_PATTERN.test(file))) return "tooling.architecture.mixed_config";
  if (files.some((file) => file.endsWith(".tsx")) && files.some((file) => file.endsWith(".ts"))) return "tooling.architecture.mixed_tsx";

  const languages = DIRECTORY_SOURCE_LANGUAGES.filter((pattern) => files.some((file) => pattern.test(file)));
  return languages.length > 1 ? "tooling.repository.mixed_languages" : null;
}

/** @param {readonly string[]} files @param {number} childCount */
export function dockerDirectoryLayoutError(files, childCount) {
  const extensions = new Set(files.map((file) => extname(file)));

  if (extensions.size > 1) return "tooling.repository.mixed_extensions";
  if (files.length === 1 && childCount === 0) return "tooling.repository.single_file_directory";

  return null;
}

/** @param {string} path */
export function validTestPlacement(path) {
  if (LEGACY_PYTHON_FIXTURE_PATTERN.test(path)) return false;
  if (path.startsWith(`${PYTHON_TEST_FIXTURE_ROOT}/`) || path.startsWith(`${PYTHON_TEST_HELPER_ROOT}/`)) return PYTHON_TEST_MODULE_PATTERN.test(path);

  const nativeFixture = NATIVE_TEST_FIXTURE_PATTERN.test(path);
  const inNativeFixtures = path.startsWith(`${NATIVE_FIXTURE_ROOT}/`);
  if (nativeFixture || inNativeFixtures) return nativeFixture && inNativeFixtures;

  const mockName = TEST_MOCK_PATTERN.test(path);
  const inMocks = path.startsWith(`${JAVASCRIPT_MOCK_ROOT}/`);
  if (mockName || inMocks) return mockName && inMocks;

  const testName = TEST_SOURCE_PATTERN.test(path);
  const fixtureName = TEST_FIXTURE_PATTERN.test(path);
  if (path.startsWith(`${JAVASCRIPT_HELPER_ROOT}/`)) return !testName && !fixtureName;

  return (testName || fixtureName) === path.startsWith(`${TEST_ROOT}/`) && fixtureName === path.startsWith(`${JAVASCRIPT_FIXTURE_ROOT}/`);
}

/** @param {string} path */
export function validDockerResourcePlacement(path) {
  if (!path.startsWith(`${DOCKER_TEST_ROOT}/`)) return true;
  if (DOCKER_TEST_MOCK_PATTERN.test(path)) return path.startsWith(`${DOCKER_TEST_MOCK_ROOT}/`);

  const inFixtures = path.startsWith(`${DOCKER_TEST_FIXTURE_ROOT}/`);
  const inMocks = path.startsWith(`${DOCKER_TEST_MOCK_ROOT}/`);

  return !inMocks && DOCKER_TEST_FIXTURE_PATTERN.test(path) === inFixtures;
}
