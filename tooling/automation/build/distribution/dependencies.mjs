/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEPENDENCY_SCOPE } from "../config/dependencies.mjs";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { DEPENDENCY_DIRECTORY, MANIFEST_PATH } from "../../../shared/repository/config/paths.mjs";
import { readJson } from "../../../shared/repository/metadata/manifest.mjs";
import messages from "../../../shared/messages/catalog.cjs";

export function npmInventory(root, packages) {
  return Object.entries(packages).filter(([path]) => path !== "").map(([path, entry]) => {
    const manifest = join(root, path, MANIFEST_PATH);
    const installed = existsSync(manifest) ? readJson(manifest) : null;
    const name = entry.name ?? path.split(`${DEPENDENCY_DIRECTORY}/`).at(-1);
    if (installed && (installed.name !== name || installed.version !== entry.version)) throw new Error(messages.errorText("tooling.licence.dependency", path));

    return { path, name, version: entry.version, license: installed?.license ?? entry.license ?? null, scope: entry.dev ? DEPENDENCY_SCOPE.development : DEPENDENCY_SCOPE.runtime, optional: entry.optional === true, installed: installed !== null };
  });
}
