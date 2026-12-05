/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { LOGIN_ENTRY, loginEntry } from "../../config/app/login";
import { ApplicationFailure } from "../../config/shared/messages/failure";

export function createLinuxLogin(home: string, configuredDirectory: string | undefined, executable: string) {
  const config = configuredDirectory && isAbsolute(configuredDirectory) ? configuredDirectory : join(home, LOGIN_ENTRY.defaultConfigDirectory);
  const directory = join(config, LOGIN_ENTRY.autostartDirectory);
  const path = join(directory, LOGIN_ENTRY.file);

  function existing() {
    if (!existsSync(path)) return null;
    if (!lstatSync(path).isFile()) throw new ApplicationFailure({ id: "error.desktop.login.conflict" });

    const value = readFileSync(path, "utf8");
    if (!value.split(/\r?\n/u).includes(LOGIN_ENTRY.owner)) throw new ApplicationFailure({ id: "error.desktop.login.conflict" });
    return value;
  }

  function read() {
    const value = existing();
    return value !== null && value === loginEntry(executable, true);
  }

  function write(enabled: boolean) {
    const previous = existing();
    const next = loginEntry(executable, enabled);
    if (previous === next || (!enabled && previous === null)) return read();

    mkdirSync(directory, { recursive: true });
    const temporary = mkdtempSync(join(directory, LOGIN_ENTRY.temporaryPrefix));
    const target = join(temporary, LOGIN_ENTRY.file);
    try {
      writeFileSync(target, next, { encoding: "utf8", mode: LOGIN_ENTRY.temporaryMode, flag: "wx" });
      // Recheck ownership before replacing the user's entry.
      if (existing() !== previous) throw new ApplicationFailure({ id: "error.desktop.login.conflict" });
      renameSync(target, path);
    } finally {
      rmSync(temporary, { recursive: true, force: true });
    }
    return read();
  }

  return { read, write };
}
