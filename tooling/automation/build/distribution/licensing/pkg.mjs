/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { copyFileSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
import { join } from "node:path";
import { PKG_LICENCE, LICENCE_RESOURCES, LICENCE_TEMPLATES } from "../../config/licensing.mjs";
import { absolute, requirePath } from "../../../../shared/repository/filesystem/paths.mjs";
import { temporaryDirectory } from "../../../../shared/repository/filesystem/temporary.mjs";
import { run } from "../../../../shared/repository/execution/process.mjs";
import messages from "../../../../shared/messages/catalog.cjs";
import { licenceTemplate } from "./template.mjs";

export function preparePkgLicence() {
  const root = absolute(PKG_LICENCE.resources);
  rmSync(root, { recursive: true, force: true });
  mkdirSync(root, { recursive: true });

  for (const [language, file] of Object.entries(LICENCE_RESOURCES.rtf)) {
    const directory = join(root, `${language}${PKG_LICENCE.localizationSuffix}`);
    mkdirSync(directory);
    copyFileSync(requirePath(file), join(directory, PKG_LICENCE.filename));
  }
}

export function bindPkgLicence(distribution) {
  const licences = distribution.match(/<license\b[^>]*\/>/gu);
  if (licences?.length !== 1) throw new Error(messages.errorText("tooling.licence.pkg_template"));

  const { filename, mimeType } = PKG_LICENCE;

  const licence = licenceTemplate(LICENCE_TEMPLATES.pkg, { filename, mimeType }).trimEnd();

  return distribution.replace(licences[0], () => licence);
}

export default async function pkgDistributionCreated(distributionFile) {
  const distribution = readFileSync(distributionFile, "utf8");
  writeFileSync(distributionFile, bindPkgLicence(distribution));
}

export function verifyPkgLicenceResources(resources, distribution) {
  const { filename, localizationSuffix, mimeType } = PKG_LICENCE;
  const unlocalized = join(resources, filename);
  assert.equal(existsSync(unlocalized), false, unlocalized);

  for (const [language, file] of Object.entries(LICENCE_RESOURCES.rtf)) {
    const relative = join(`${language}${localizationSuffix}`, filename);
    const actual = readFileSync(join(resources, relative));
    const expected = readFileSync(requirePath(file));
    assert.ok(actual.equals(expected), relative);
  }

  const licences = distribution.match(/<license\b[^>]*\/>/gu);
  assert.equal(licences?.length, 1);
  const licence = licences?.[0];
  assert.equal(licence?.match(/\sfile\s*=\s*(?:"([^"]*)"|'([^']*)')/u)?.slice(1).find((value) => value !== undefined), filename);
  assert.equal(licence?.match(/\smime-type\s*=\s*(?:"([^"]*)"|'([^']*)')/u)?.slice(1).find((value) => value !== undefined), mimeType);
}

export function verifyPkgLicence(artifact) {
  const { archive } = PKG_LICENCE;
  const temporary = temporaryDirectory("pkg-licence");
  const expanded = join(temporary, archive.resources);

  try {
    run(archive.command, [archive.expand, requirePath(artifact), expanded]);
    const resources = join(expanded, archive.resources);
    const distribution = readFileSync(join(expanded, archive.distribution), "utf8");

    verifyPkgLicenceResources(resources, distribution);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}
