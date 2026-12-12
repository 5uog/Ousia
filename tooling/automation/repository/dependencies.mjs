/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readJson } from "../../shared/project/metadata/manifest.mjs";
import { DEPENDENCY_DIRECTORY, MANIFEST_PATH } from "../../shared/project/config/paths.mjs";
import messages from "../../shared/messages/catalog.cjs";

export function requireDevelopmentDependencies() {
  const manifest = readJson(MANIFEST_PATH);
  const dependencies = { ...manifest.dependencies, ...manifest.devDependencies };
  const unavailable = [];

  for (const [name, version] of Object.entries(dependencies)) {
    try {
      const installed = readJson(`${DEPENDENCY_DIRECTORY}/${name}/package.json`);
      if (installed.version !== version) unavailable.push(`${name}@${version}`);
    } catch {
      unavailable.push(`${name}@${version}`);
    }
  }

  if (unavailable.length) throw new Error(messages.errorText("tooling.dependencies.incomplete", unavailable.join(", ")));
}
