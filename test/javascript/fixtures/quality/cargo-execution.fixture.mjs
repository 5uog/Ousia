/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CARGO_EXECUTION } from "../../../../tooling/repository/config/cargo.mjs";
import { cargoFixture } from "../config/cargo.fixture.mjs";

const nonWindowsExtension = "";

/** @param {import("node:test").TestContext} t */
export function createCargoExecutionFixture(t) {
  const root = mkdtempSync(join(tmpdir(), cargoFixture.temporaryPrefix));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const home = join(root, cargoFixture.home);
  const bin = join(home, CARGO_EXECUTION.binaryDirectory);
  const empty = join(root, cargoFixture.empty);
  const extension = process.platform === "win32" ? CARGO_EXECUTION.windowsExtension : nonWindowsExtension;
  const executable = join(bin, `${CARGO_EXECUTION.command}${extension}`);
  mkdirSync(bin, { recursive: true });
  mkdirSync(empty);
  copyFileSync(process.execPath, executable);

  /** @type {string[]} */
  const excluded = [cargoFixture.pathEnvironment, CARGO_EXECUTION.overrideEnvironment, CARGO_EXECUTION.homeEnvironment];
  const environment = Object.fromEntries(Object.entries(process.env).filter(([name]) => !excluded.includes(name.toUpperCase())));
  const env = { ...environment, [cargoFixture.pathEnvironment]: empty, [CARGO_EXECUTION.homeEnvironment]: home };

  return { root, bin, env };
}
