/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { openTerminalControl } from "../../../render-measure/src/control/terminal.mjs";

const require = createRequire(import.meta.url);

if (process.argv[2] === "dispatch") {
  const result = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { stdio: "inherit", windowsHide: true });
  process.exitCode = result.status ?? 1;
} else {
  const directory = mkdtempSync(join(tmpdir(), "ousia-control-"));
  const terminal = await openTerminalControl(directory, (text) => {
    console.log(text);
    if (text === "startup") terminal.cancel();
  });
  try {
    const fixture = require.resolve("./render-control.fixture.mjs");
    const child = spawn(process.execPath, [fixture], {
      env: { ...process.env, ...terminal.environment },
      stdio: ["ignore", "ignore", "inherit"]
    });
    const [code] = await once(child, "close");
    process.exitCode = code ?? 1;
  } finally {
    await terminal.close();
    rmSync(directory, { recursive: true, force: true });
  }
}
