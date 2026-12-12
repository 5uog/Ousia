/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { Workspace, PositionEncoding } from "@astral-sh/ruff-wasm-nodejs";
import { PYTHON_FORMAT_OPTIONS, PYTHON_SOURCE_PATTERN } from "./config/format/python.mjs";
import { collectFiles } from "../../shared/project/filesystem/files.mjs";

export function pythonFiles() {
  return collectFiles(["."], (file) => PYTHON_SOURCE_PATTERN.test(file));
}

/**
 * @template T
 * @param {(workspace: Workspace) => T} operation
 * @returns {T}
 */
export function withPythonWorkspace(operation) {
  const workspace = new Workspace(PYTHON_FORMAT_OPTIONS, PositionEncoding.Utf16);

  try {
    return operation(workspace);
  } finally {
    workspace.free();
  }
}
