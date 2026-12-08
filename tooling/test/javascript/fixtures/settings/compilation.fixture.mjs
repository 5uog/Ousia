/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { after } from "node:test";
import ts from "typescript";
import { requirePath } from "../../../../repository/src/filesystem/paths.mjs";
import { MANIFEST_PATH } from "../../../../repository/config/paths.mjs";

export const compilerOptions = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true };

/** @param {readonly string[]} owners */
export function compiledSettingsSources(owners) {
  const root = mkdtempSync(join(tmpdir(), "ousia-settings-"));
  after(() => rmSync(root, { recursive: true, force: true }));

  function emit(relative) {
    for (const entry of readdirSync(requirePath(relative), { withFileTypes: true })) {
      const path = `${relative}/${entry.name}`;
      if (entry.isDirectory()) emit(path);
      else if (/\.(?:ts|json)$/u.test(path)) {
        const output = join(root, path.replace(/\.ts$/u, ".js"));
        mkdirSync(dirname(output), { recursive: true });

        if (path.endsWith(".json")) copyFileSync(requirePath(path), output);
        else writeFileSync(output, ts.transpileModule(readFileSync(requirePath(path), "utf8"), { compilerOptions }).outputText);
      }
    }
  }

  for (const owner of owners) emit(`src/${owner}`);
  copyFileSync(requirePath(MANIFEST_PATH), join(root, MANIFEST_PATH));
  return root;
}
