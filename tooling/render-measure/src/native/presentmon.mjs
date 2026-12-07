/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createHash, randomUUID } from "node:crypto";
import { existsSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync } from "node:fs";
import { delimiter, extname, isAbsolute, join } from "node:path";
import { createInterface } from "node:readline/promises";
import messages from "../../../messages/src/catalog.cjs";
import { PRESENTMON } from "../../config/presentmon.mjs";
import { diagnostic, writeJson } from "../files.mjs";
import { probe } from "./probe.mjs";

/** @param {string[]} args */
export function presentMonOptions(args) {
  if (!args.length) return { path: null, disabled: false };
  if (args.length === 1 && args[0] === PRESENTMON.skipOption) return { path: null, disabled: true };
  const path = args.length === 2 && args[0] === PRESENTMON.option ? args[1] : args.length === 1 && args[0].startsWith(`${PRESENTMON.option}=`) ? args[0].slice(PRESENTMON.option.length + 1) : null;
  if (!path || !isAbsolute(path)) throw new Error(messages.errorText("tooling.render_measure.invalid", args.join(" ")));
  return { path, disabled: false };
}

/** @param {string} path @param {typeof probe} [runProbe] */
export function inspectPresentMon(path, runProbe = probe) {
  try {
    if (!isAbsolute(path) || extname(path).toLowerCase() !== PRESENTMON.executableExtension || !statSync(path).isFile()) throw new Error(messages.errorText("tooling.render_measure.invalid", path));
    const executable = realpathSync(path);
    const result = runProbe(executable, [PRESENTMON.helpOption]);
    const help = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
    const flags = new Set(help.match(PRESENTMON.optionPattern) ?? []);
    const missingFlags = Object.values(PRESENTMON.flags).filter((flag) => !flags.has(flag));
    const version = help.match(PRESENTMON.versionPattern)?.[1] ?? null;
    // PresentMon prints help to stderr and may return a nonzero status for the help request.
    const available = !result.error && !result.signal && result.status !== null && version !== null && missingFlags.length === 0;
    return { state: available ? "available" : "incompatible", path: executable, version, sha256: createHash("sha256").update(readFileSync(executable)).digest("hex"), missingFlags, probe: result };
  } catch (error) {
    return { state: "unavailable", path, diagnostic: diagnostic(error) };
  }
}

/** @param {string} root @param {NodeJS.ProcessEnv} environment */
export function presentMonCandidates(root, environment) {
  const directories = [join(root, ...PRESENTMON.managedDirectory)];
  const drive = environment.SystemDrive;
  if (drive) directories.push(join(`${drive}\\`, ...PRESENTMON.toolsDirectory));
  for (const base of [environment.ProgramFiles, environment["ProgramFiles(x86)"], environment.ProgramW6432]) if (base) directories.push(join(base, ...PRESENTMON.consoleDirectory));
  for (const directory of (environment.PATH ?? "").split(delimiter)) {
    const unquoted = directory.replace(/^"|"$/gu, "");
    if (isAbsolute(unquoted)) directories.push(unquoted);
  }

  const candidates = new Set();
  for (const directory of new Set(directories.filter(isAbsolute))) {
    try {
      for (const name of readdirSync(directory).filter((name) => PRESENTMON.executablePattern.test(name)).sort()) candidates.add(join(directory, name));
    } catch {
      // An absent or inaccessible search directory is not an installed executable.
    }
  }
  return [...candidates];
}

/** @param {string} root */
export function readPresentMonSettings(root) {
  const path = join(root, PRESENTMON.settings);
  if (!existsSync(path)) return null;
  const settings = JSON.parse(readFileSync(path, "utf8"));
  if (settings?.version !== PRESENTMON.settingsVersion || typeof settings.path !== "string" || !isAbsolute(settings.path)) throw new Error(messages.errorText("tooling.render_measure.invalid", path));
  return settings.path;
}

/** @param {string} root @param {ReturnType<typeof inspectPresentMon>} selection */
export function savePresentMonSettings(root, selection) {
  if (selection.state !== "available") throw new Error(messages.errorText("tooling.render_measure.presentmon_invalid", selection.path));
  const temporary = `${PRESENTMON.settings}.${randomUUID()}.tmp`;
  try {
    writeJson(root, temporary, { version: PRESENTMON.settingsVersion, path: selection.path });
    renameSync(join(root, temporary), join(root, PRESENTMON.settings));
  } finally {
    rmSync(join(root, temporary), { force: true });
  }
}

/** @param {string} root @param {string[]} args */
export async function configurePresentMon(root, args) {
  const options = presentMonOptions(args);
  if (process.platform !== "win32") {
    if (options.path) throw new Error(messages.errorText("tooling.render_measure.invalid", PRESENTMON.option));
    return { state: "unsupported", path: null };
  }
  if (options.disabled) return { state: "disabled", path: null };

  const attempts = [];
  const select = (path, source) => {
    const selection = inspectPresentMon(path);
    attempts.push({ source, ...selection });
    if (selection.state !== "available") return null;
    savePresentMonSettings(root, selection);
    console.log(messages.logText("tooling.render_measure.presentmon_ready", selection.path, selection.version));
    return { ...selection, source, attempts };
  };
  if (options.path) {
    const selection = select(options.path, "explicit");
    if (selection) return selection;
    throw new Error(messages.errorText("tooling.render_measure.presentmon_invalid", options.path), { cause: attempts[0] });
  }

  const saved = readPresentMonSettings(root);
  if (saved) {
    const selection = select(saved, "saved");
    if (selection) return selection;
    console.error(messages.errorText("tooling.render_measure.presentmon_invalid", saved));
  }
  for (const path of presentMonCandidates(root, process.env)) {
    if (path === saved) continue;
    const selection = select(path, "discovered");
    if (selection) return selection;
  }

  if (process.stdin.isTTY) {
    const input = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const path = (await input.question(messages.logText("tooling.render_measure.presentmon_prompt", PRESENTMON.releaseUrl))).trim().replace(/^"|"$/gu, "");
      if (path) {
        const selection = select(path, "interactive");
        if (selection) return selection;
        throw new Error(messages.errorText("tooling.render_measure.presentmon_invalid", path), { cause: attempts.at(-1) });
      }
    } finally {
      input.close();
    }
  }
  throw new Error(messages.errorText("tooling.render_measure.presentmon_missing", PRESENTMON.releaseUrl, PRESENTMON.option, PRESENTMON.skipOption));
}
