/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { SVG_ASSET_POLICY } from "../config/svg-assets.mjs";
import messages from "../../messages/src/catalog.cjs";

/** @param {string} directory @param {unknown[]} stems */
export function verifySvgAssets(directory, stems) {
  assert.ok(stems.length > 0, messages.errorText("tooling.assets.empty"));
  const expected = new Set();

  for (const stem of stems) {
    assert.ok(typeof stem === "string" && SVG_ASSET_POLICY.stem.test(stem), messages.errorText("tooling.assets.manifest", String(stem)));
    const name = `${stem}${SVG_ASSET_POLICY.extension}`;
    assert.ok(!expected.has(name), messages.errorText("tooling.assets.manifest", name));
    expected.add(name);
  }

  const entries = readdirSync(directory, { withFileTypes: true });

  for (const entry of entries) {
    assert.ok(entry.isFile() && expected.has(entry.name), messages.errorText("tooling.assets.unexpected", entry.name));
  }

  const present = new Set(entries.map((entry) => entry.name));

  for (const name of expected) {
    assert.ok(present.has(name), messages.errorText("tooling.requirement", name));
    const path = join(directory, name);
    assert.match(readFileSync(path, "utf8"), SVG_ASSET_POLICY.markup, messages.errorText("tooling.assets.invalid", name));
  }

  return expected.size;
}
