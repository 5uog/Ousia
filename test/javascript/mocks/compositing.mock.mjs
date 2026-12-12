/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/** @param {string} emptySwitch */
export function createCommandLineMock(emptySwitch) {
  /** @type {Map<string, string>} */
  const values = new Map();
  /** @type {string[][]} */
  const writes = [];
  const commandLine = {
    /** @param {string} name */
    getSwitchValue: (name) => values.get(name) ?? emptySwitch,
    /** @param {string} name @param {string} value */
    appendSwitch(name, value) {
      values.set(name, value);
      writes.push([name, value]);
    }
  };

  return { values, writes, commandLine };
}
