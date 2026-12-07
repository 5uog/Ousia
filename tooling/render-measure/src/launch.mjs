/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { cpSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync } from "node:fs";
import { join, relative } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { BUILD_PATHS, DEVELOPMENT_RESTART } from "../../build/config/paths.mjs";
import { ASSET_PATHS, DEPENDENCY_DIRECTORY, MANIFEST_PATH, PROJECT_ROOT } from "../../repository/config/paths.mjs";
import { absolute } from "../../repository/src/paths.mjs";
import { run } from "../../repository/src/process.mjs";
import { RELEASE_NOTES_PATH } from "../../build/config/packaging.mjs";
import { electronExecutable } from "../../build/src/electron.mjs";
import { prepareDesktop } from "../../build/src/desktop.mjs";
import messages from "../../messages/src/catalog.cjs";
import { CAPTURE } from "../config/contract.mjs";
import { diagnostic, sourceIdentity, writeJson } from "./files.mjs";
import { analyzeSession } from "./analysis/session.mjs";

export async function launch() {
  const archiveCommand = process.platform === "win32" ? "tar.exe" : "zip";
  const archiveProbe = spawnSync(archiveCommand, [process.platform === "win32" ? "--version" : "-v"], { stdio: "ignore" });
  if (archiveProbe.status !== 0) throw new Error(messages.errorText("tooling.requirement", archiveCommand));
  prepareDesktop();
  const root = absolute(CAPTURE.directory);
  mkdirSync(root, { recursive: true });
  const directory = mkdtempSync(join(root, "session-"));
  const application = join(directory, CAPTURE.application);
  const results = join(directory, CAPTURE.results);
  mkdirSync(application, { recursive: true });
  mkdirSync(results);

  const manifest = JSON.parse(readFileSync(absolute(MANIFEST_PATH), "utf8"));
  for (const path of [BUILD_PATHS.appOutput, BUILD_PATHS.workerOutput, ASSET_PATHS.applicationIcons, RELEASE_NOTES_PATH]) cpSync(absolute(path), join(application, path), { recursive: true });
  symlinkSync(absolute(DEPENDENCY_DIRECTORY), join(application, DEPENDENCY_DIRECTORY), process.platform === "win32" ? "junction" : "dir");
  cpSync(absolute(CAPTURE.fixtures), join(results, CAPTURE.fixtureDirectory), { recursive: true });
  writeJson(application, MANIFEST_PATH, { ...manifest, main: relative(application, absolute(CAPTURE.entry)) });
  writeJson(results, CAPTURE.manifest, { contract: CAPTURE.version, product: manifest.version, expectedElectron: manifest.devDependencies.electron, source: sourceIdentity(), startedAt: new Date().toISOString(), launch: "unpackaged-build-copy" });

  /** @type {NodeJS.ProcessEnv} */
  const env = { ...process.env, [CAPTURE.environment]: directory };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.NODE_OPTIONS;
  const executable = electronExecutable();
  const child = spawn(executable, [application, DEVELOPMENT_RESTART.launchArgument], {
    cwd: PROJECT_ROOT,
    env,
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: false
  });
  child.stdout.pipe(process.stdout);
  child.stderr.pipe(process.stderr);
  child.stdin.on("error", () => {});
  process.stdin.pipe(child.stdin);
  const cancel = () => child.stdin.end();
  process.on("SIGINT", cancel);
  /** @type {{ code?: number | null, signal?: NodeJS.Signals | null, error?: ReturnType<typeof diagnostic> }} */
  let outcome;

  try {
    outcome = await new Promise((resolve) => {
      child.once("error", (error) => resolve({ error: diagnostic(error) }));
      child.once("close", (code, signal) => resolve({ code, signal }));
    });
  } finally {
    process.removeListener("SIGINT", cancel);
    process.stdin.unpipe(child.stdin);
    process.stdin.pause();
    writeJson(results, "process-exit.json", outcome ?? { interrupted: true });
    try {
      analyzeSession(results);
    } catch (error) {
      writeJson(results, CAPTURE.summary, { state: "failed", diagnostic: diagnostic(error) });
    }
    const archive = `${directory}.zip`;
    if (process.platform === "win32") run(archiveCommand, ["-a", "-cf", archive, "-C", results, "."]);
    else run(archiveCommand, ["-r", archive, "."], { cwd: results });
    console.log(messages.logText("tooling.render_measure.archive", archive));
  }
  return outcome?.code === 0 ? 0 : 1;
}
