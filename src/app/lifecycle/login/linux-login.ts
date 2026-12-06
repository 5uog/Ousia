/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, isAbsolute, join } from "node:path";
import { LOGIN_ENTRY, loginEntry } from "../../../config/app/desktop/login";
import { ApplicationFailure } from "../../../config/shared/messages/failure";

export function createLinuxLogin(home: string, configuredDirectory: string | undefined, executable: string, systemDirectories?: string) {
  const config = configuredDirectory && isAbsolute(configuredDirectory) ? configuredDirectory : join(home, LOGIN_ENTRY.defaultConfigDirectory);
  const directory = join(config, LOGIN_ENTRY.autostartDirectory);
  const path = join(directory, LOGIN_ENTRY.file);

  const systemRoots = (systemDirectories || LOGIN_ENTRY.defaultSystemConfigDirectory).split(delimiter).filter(isAbsolute);
  const systemEntryExists = () => systemRoots.some((root) => existsSync(join(root, LOGIN_ENTRY.autostartDirectory, LOGIN_ENTRY.file)));

  function existing() {
    const stat = lstatSync(path, { throwIfNoEntry: false });
    if (!stat) return null;
    if (!stat.isFile()) throw new ApplicationFailure({ id: "error.desktop.login.conflict" });

    const value = readFileSync(path, "utf8");
    if (!value.split(/\r?\n/u).includes(LOGIN_ENTRY.owner)) throw new ApplicationFailure({ id: "error.desktop.login.conflict" });
    return value;
  }

  function read() {
    const value = existing();
    if (value === null) return systemEntryExists() ? null : false;
    if (value.split(/\r?\n/u).includes(LOGIN_ENTRY.disabled)) return false;
    return value === loginEntry(executable, true) ? true : null;
  }

  function write(enabled: boolean) {
    const previous = existing();
    const next = loginEntry(executable, enabled);
    if (previous === next || (!enabled && previous === null && !systemEntryExists())) return read();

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

  function reconcile(enabled: boolean) {
    const value = existing();
    if (enabled && value !== null && read() === null) {
      const entryShape = (entry: string) => entry.split("\n").filter((line) => !line.startsWith(LOGIN_ENTRY.execPrefix));
      if (value.split("\n").filter((line) => line.startsWith(LOGIN_ENTRY.execPrefix)).length === 1 && JSON.stringify(entryShape(value)) === JSON.stringify(entryShape(loginEntry(executable, true)))) return write(true);
    }
    return read();
  }

  return { read, write, reconcile };
}
