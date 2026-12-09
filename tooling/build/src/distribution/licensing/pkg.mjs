/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { copyFileSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import assert from "node:assert/strict";
import { join } from "node:path";
import { PKG_LICENCE, LICENCE_RESOURCES } from "../../../config/licensing.mjs";
import { absolute, requirePath } from "../../../../repository/src/filesystem/paths.mjs";
import { temporaryDirectory } from "../../../../repository/src/filesystem/temporary.mjs";
import { run } from "../../../../repository/src/execution/process.mjs";
import messages from "../../../../messages/src/catalog.cjs";

export function preparePkgLicence() {
  const root = absolute(PKG_LICENCE.resources);
  rmSync(root, { recursive: true, force: true });
  mkdirSync(root, { recursive: true });

  for (const [language, file] of Object.entries(LICENCE_RESOURCES.rtf)) {
    const directory = join(root, `${language}${PKG_LICENCE.localizationSuffix}`);
    mkdirSync(directory);
    copyFileSync(requirePath(file), join(directory, PKG_LICENCE.filename));
  }
  copyFileSync(requirePath(LICENCE_RESOURCES.rtf[PKG_LICENCE.fallback]), join(root, PKG_LICENCE.filename));
}

export function bindPkgLicence(distribution) {
  const licences = distribution.match(/<license\b[^>]*\/>/gu);
  if (licences?.length !== 1) throw new Error(messages.errorText("tooling.licence.pkg_template"));

  return distribution.replace(licences[0], `<license file="${PKG_LICENCE.filename}"/>`);
}

export default async function pkgDistributionCreated(distributionFile) {
  const distribution = readFileSync(distributionFile, "utf8");
  writeFileSync(distributionFile, bindPkgLicence(distribution));
}

export function verifyPkgLicence(artifact) {
  const { archive, resources, filename, localizationSuffix } = PKG_LICENCE;
  const temporary = temporaryDirectory("pkg-licence");
  const expanded = join(temporary, archive.resources);
  try {
    run(archive.command, [archive.expand, requirePath(artifact), expanded]);
    const packaged = join(expanded, archive.resources);
    const source = absolute(resources);
    for (const directory of ["", ...Object.keys(LICENCE_RESOURCES.rtf).map((language) => `${language}${localizationSuffix}`)]) {
      const relative = join(directory, filename);
      assert.deepEqual(readFileSync(join(packaged, relative)), readFileSync(join(source, relative)), relative);
    }
    const distribution = readFileSync(join(expanded, archive.distribution), "utf8");
    const licences = distribution.match(/<license\b[^>]*\/>/gu);
    assert.equal(licences?.length, 1);
    assert.ok(licences?.[0]?.includes(`file="${filename}"`));
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}
