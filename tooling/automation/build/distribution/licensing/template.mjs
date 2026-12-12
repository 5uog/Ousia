/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { requirePath } from "../../../../shared/repository/filesystem/paths.mjs";

/**
 * @param {string} path
 * @param {Record<string, string | number>} values
 */
export function licenceTemplate(path, values) {
  const source = readFileSync(requirePath(path), "utf8");
  const used = new Set();
  const result = source.replace(/@@([\w.]+)@@/gu, (_, name) => {
    assert.ok(Object.hasOwn(values, name), `${path}: ${name}`);
    const value = values[name];
    assert.ok(typeof value === "string" || typeof value === "number", `${path}: ${name}`);
    used.add(name);

    return String(value);
  });

  assert.deepEqual([...used].sort(), Object.keys(values).sort(), path);
  return result;
}
