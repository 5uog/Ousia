/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { TEST_ROOT, JAVASCRIPT_FIXTURE_ROOT } from "../../../repository/config/paths.mjs";
import { DIRECTORY_DATA_PATTERN, DIRECTORY_SOURCE_LANGUAGES, TEST_SOURCE_PATTERN, TEST_FIXTURE_PATTERN, PYTHON_TEST_ROOT, PYTHON_TEST_FIXTURE_PATTERN } from "../../config/repository.mjs";

/** @param {readonly string[]} files */
export function directoryLayoutError(files) {
  if (files.some((file) => DIRECTORY_DATA_PATTERN.test(file)) && !files.every((file) => DIRECTORY_DATA_PATTERN.test(file))) return "tooling.architecture.mixed_config";
  if (files.some((file) => file.endsWith(".tsx")) && files.some((file) => file.endsWith(".ts"))) return "tooling.architecture.mixed_tsx";

  const languages = DIRECTORY_SOURCE_LANGUAGES.filter((pattern) => files.some((file) => pattern.test(file)));
  return languages.length > 1 ? "tooling.repository.mixed_languages" : null;
}

/** @param {string} path */
export function validTestPlacement(path) {
  if (PYTHON_TEST_FIXTURE_PATTERN.test(path)) return path.startsWith(`${PYTHON_TEST_ROOT}/`);

  const testName = TEST_SOURCE_PATTERN.test(path);
  const fixtureName = TEST_FIXTURE_PATTERN.test(path);
  return (testName || fixtureName) === path.startsWith(`${TEST_ROOT}/`) && fixtureName === path.startsWith(`${JAVASCRIPT_FIXTURE_ROOT}/`);
}
