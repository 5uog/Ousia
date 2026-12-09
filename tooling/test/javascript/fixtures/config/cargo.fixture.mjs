/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const cargoFixture = Object.freeze({
  temporaryPrefix: "ousia-cargo-",
  home: "cargo-home",
  empty: "empty",
  absent: "absent",
  marker: "invocations.txt",
  pathEnvironment: "PATH",
  arguments: ["--version"],
  exitCode: 17,
  exitProgram: "require('node:fs').appendFileSync(process.argv[1], 'x'); process.exit(Number(process.argv[2]));"
});
