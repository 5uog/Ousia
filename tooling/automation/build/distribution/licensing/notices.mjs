/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEPENDENCY_SCOPE } from "../../config/dependencies.mjs";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { npmInventory } from "../dependencies.mjs";
import { LICENCE_RESOURCES, NOTICE_FILENAME } from "../../config/licensing.mjs";
import { LOCK_PATH, PROJECT_ROOT } from "../../../../shared/repository/config/paths.mjs";
import { absolute } from "../../../../shared/repository/filesystem/paths.mjs";
import { readJson } from "../../../../shared/repository/metadata/manifest.mjs";
import messages from "../../../../shared/messages/catalog.cjs";

export function collectRuntimeNotices(root, packages) {
  const sections = [];

  for (const entry of npmInventory(root, packages)) {
    if (entry.scope === DEPENDENCY_SCOPE.development) continue;
    if (!entry.installed && entry.optional) continue;
    if (!entry.installed) throw new Error(messages.errorText("tooling.licence.dependency", entry.path));

    const { path, name, version } = entry;
    const directory = join(root, path);
    const notices = readdirSync(directory, { withFileTypes: true }).filter((file) => file.isFile() && NOTICE_FILENAME.test(file.name)).map((file) => file.name).sort();
    if (!notices.length) throw new Error(messages.errorText("tooling.licence.notice", path));

    for (const file of notices) {
      const body = readFileSync(join(directory, file));
      if (!body.length) throw new Error(messages.errorText("tooling.licence.notice", join(path, file)));

      sections.push(Buffer.from(`\n${name}@${version} — ${file}\n\n`), body, Buffer.from("\n"));
    }
  }

  return Buffer.concat(sections);
}

export function prepareRuntimeNotices() {
  const notices = collectRuntimeNotices(PROJECT_ROOT, readJson(LOCK_PATH).packages);

  mkdirSync(absolute(LICENCE_RESOURCES.directory), { recursive: true });
  writeFileSync(absolute(LICENCE_RESOURCES.notices), notices);
}
