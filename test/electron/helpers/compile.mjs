/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readdirSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { after } from "node:test";
import ts from "typescript";
import { requirePath } from "../../../tooling/shared/repository/filesystem/paths.mjs";
import { MANIFEST_PATH } from "../../../tooling/shared/repository/config/paths.mjs";
import { temporaryDirectory } from "../../../tooling/shared/repository/filesystem/temporary.mjs";
import { BUILD_PATHS } from "../../../tooling/automation/build/config/paths.mjs";
import { COMPILATION_POLICY, compilerOptions } from "../config/compilation.mjs";

/** @param {readonly string[]} owners @param {string} [destination] */
export function compileSources(owners, destination) {
  const root = destination ?? temporaryDirectory(COMPILATION_POLICY.scope);
  if (destination === undefined) after(() => rmSync(root, { recursive: true, force: true }));

  function emit(relative) {
    for (const entry of readdirSync(requirePath(relative), { withFileTypes: true })) {
      const path = `${relative}/${entry.name}`;
      if (entry.isDirectory()) emit(path);
      else if (COMPILATION_POLICY.sourcePattern.test(path)) {
        const output = join(root, path.replace(/\.ts$/u, ".js"));
        mkdirSync(dirname(output), { recursive: true });

        if (path.endsWith(".json")) copyFileSync(requirePath(path), output);
        else writeFileSync(output, ts.transpileModule(readFileSync(requirePath(path), "utf8"), { compilerOptions }).outputText);
      }
    }
  }

  for (const owner of owners) emit(`${BUILD_PATHS.source}/${owner}`);
  copyFileSync(requirePath(MANIFEST_PATH), join(root, MANIFEST_PATH));
  return root;
}
