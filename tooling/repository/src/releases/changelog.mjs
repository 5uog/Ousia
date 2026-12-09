/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { lstatSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TextDecoder } from "node:util";
import { CHANGELOG } from "../../config/changelog.mjs";
import { PRODUCT_VERSION_PATTERN, RELEASE_SOURCE } from "../../config/manifest.mjs";
import { compareVersions } from "../../../../src/config/settings/updates/version.ts";
import messages from "../../../messages/src/catalog.cjs";

const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

/** @param {string} root */
function renderChangelog(root) {
  const { notesDirectory, notesExtension, tagPrefix } = RELEASE_SOURCE;
  const directory = join(root, notesDirectory);
  if (!lstatSync(directory, { throwIfNoEntry: false })?.isDirectory()) throw new Error(messages.errorText("tooling.changelog.directory", notesDirectory));

  const releases = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const relative = `${notesDirectory}/${entry.name}`;
    if (!entry.isFile()) throw new Error(messages.errorText("tooling.changelog.document", relative));
    if (!entry.name.toLowerCase().endsWith(notesExtension)) continue;

    const tag = entry.name.slice(0, -notesExtension.length);
    const version = tag.slice(tagPrefix.length);
    if (!entry.name.endsWith(notesExtension) || !tag.startsWith(tagPrefix) || !PRODUCT_VERSION_PATTERN.test(version)) throw new Error(messages.errorText("tooling.changelog.document", relative));

    const document = decoder.decode(readFileSync(join(directory, entry.name)));
    const heading = document.split("\n", 1)[0].trimEnd();
    const prefix = `# [${tag}] `;
    if (!heading.startsWith(prefix) || heading.length === prefix.length) throw new Error(messages.errorText("tooling.changelog.heading", relative));

    const subtitle = heading.slice(prefix.length).replace(/[\\[\]*_`<>&~]/gu, "\\$&");
    releases.push({ version, link: `- [[${tag}] ${subtitle}](${relative})` });
  }

  releases.sort((left, right) => compareVersions(right.version, left.version, PRODUCT_VERSION_PATTERN));

  const sections = /** @type {string[]} */ ([CHANGELOG.heading, CHANGELOG.instruction]);
  if (releases.length) sections.push(releases.map(({ link }) => link).join("\n"));

  return `${sections.join("\n\n")}\n`;
}

/** @param {string} root @param {boolean} check */
export function reconcileChangelog(root, check) {
  const expected = Buffer.from(renderChangelog(root), "utf8");
  const path = join(root, CHANGELOG.path);
  const existing = lstatSync(path, { throwIfNoEntry: false });
  if (existing && !existing.isFile()) throw new Error(messages.errorText("tooling.changelog.document", CHANGELOG.path));

  if (existing && readFileSync(path).equals(expected)) return;
  if (check) throw new Error(messages.errorText("tooling.changelog.stale", CHANGELOG.path));

  writeFileSync(path, expected);
}
