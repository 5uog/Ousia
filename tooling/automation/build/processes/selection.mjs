/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { posix, win32 } from "node:path";
import { PRODUCT_NAME } from "../../../shared/repository/config/manifest.mjs";

const windowsPath = (path) => win32.normalize(path).toLowerCase();

/**
 * @param {{Name: string, ExecutablePath?: string | null}[]} processes
 * @param {string} product
 * @param {string[]} executables
 */
export function hasActiveApplication(processes, product, executables) {
  const productExecutable = `${product}.exe`.toLowerCase();
  const expected = new Set(executables.map(windowsPath));
  return processes.some(({ Name, ExecutablePath }) => Name.toLowerCase() === productExecutable || (ExecutablePath && expected.has(windowsPath(ExecutablePath))));
}

/**
 * @param {string[]} processes
 * @param {string[]} executables
 * @param {string} platform
 */
export function hasActivePosixApplication(processes, executables, platform) {
  const expected = new Set(executables.map((path) => posix.normalize(path)));
  const macBundle = `/${PRODUCT_NAME}.app/Contents/MacOS/${PRODUCT_NAME}`;
  return processes.some((path) => expected.has(posix.normalize(path)) || (platform === "darwin" && path.endsWith(macBundle)));
}

/**
 * @param {string[]} executables
 * @param {string[]} roots
 * @param {string} platform
 */
export function dependencyExecutables(executables, roots, platform) {
  const path = platform === "win32" ? win32 : posix;

  return [...new Set(executables.filter((executable) => roots.some((root) => {
    const relative = path.relative(root, executable);
    return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
  })))];
}
