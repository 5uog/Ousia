/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export const cargoFixture = Object.freeze({
  temporaryPrefix: "ousia-cargo-",
  home: "cargo-home",
  empty: "empty",
  absent: "absent",
  marker: "invocations.txt",
  pathEnvironment: "PATH",
  arguments: ["--version"],
  exitCode: 17,
  exitScript: require.resolve("../quality/cargo-exit.fixture.cjs"),
  markerContent: "x"
});
