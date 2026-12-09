/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { LICENCE_RESOURCES, NOTICE_FILENAME } from "../../../config/licensing.mjs";
import { LOCK_PATH, MANIFEST_PATH, PROJECT_ROOT } from "../../../../repository/config/paths.mjs";
import { absolute } from "../../../../repository/src/filesystem/paths.mjs";
import { readJson } from "../../../../repository/src/metadata/manifest.mjs";
import messages from "../../../../messages/src/catalog.cjs";

export function collectRuntimeNotices(root, packages) {
  const sections = [];

  for (const [path, entry] of Object.entries(packages)) {
    if (!path || entry.dev) continue;

    const directory = join(root, path);
    const manifest = join(directory, MANIFEST_PATH);
    if (!existsSync(manifest) && entry.optional) continue;
    if (!existsSync(manifest)) throw new Error(messages.errorText("tooling.licence.dependency", path));

    const installed = JSON.parse(readFileSync(manifest, "utf8"));
    if (installed.version !== entry.version || typeof installed.name !== "string") throw new Error(messages.errorText("tooling.licence.dependency", path));

    const notices = readdirSync(directory, { withFileTypes: true }).filter((file) => file.isFile() && NOTICE_FILENAME.test(file.name)).map((file) => file.name).sort();
    if (!notices.length) throw new Error(messages.errorText("tooling.licence.notice", path));

    for (const file of notices) {
      const body = readFileSync(join(directory, file));
      if (!body.length) throw new Error(messages.errorText("tooling.licence.notice", join(path, file)));

      sections.push(Buffer.from(`\n${installed.name}@${installed.version} — ${file}\n\n`), body, Buffer.from("\n"));
    }
  }

  return Buffer.concat(sections);
}

export function prepareRuntimeNotices() {
  const notices = collectRuntimeNotices(PROJECT_ROOT, readJson(LOCK_PATH).packages);

  mkdirSync(absolute(LICENCE_RESOURCES.directory), { recursive: true });
  writeFileSync(absolute(LICENCE_RESOURCES.notices), notices);
}
