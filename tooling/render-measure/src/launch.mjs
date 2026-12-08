/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { BUILD_DIRECTORY_REMOVAL, DEVELOPMENT_RESTART } from "../../build/config/paths.mjs";
import { MANIFEST_PATH, PROJECT_ROOT } from "../../repository/config/paths.mjs";
import { absolute } from "../../repository/src/paths.mjs";
import { electronExecutable } from "../../build/src/electron.mjs";
import { prepareDesktop } from "../../build/src/desktop.mjs";
import messages from "../../messages/src/catalog.cjs";
import { CAPTURE, TRACE_TRANSPORT } from "../config/contract.mjs";
import { diagnostic, sourceIdentity, writeJson } from "./files.mjs";
import { analyzeSession } from "./analysis/session.mjs";
import { stageApplication } from "./staging.mjs";
import { configurePresentMon } from "./native/presentmon.mjs";
import { CONTROL } from "../config/control.mjs";
import { AUTOMATION } from "../config/automation.mjs";
import { automationOptions } from "./automation/plan.mjs";
import { openTerminalControl } from "./control/terminal.mjs";
import { buildDragHelper } from "./automation/native-build.mjs";
import { STORAGE } from "../config/storage.mjs";
import { appendBoundedLog, requireStorage } from "./storage.mjs";
import { archiveSession, preflightArchive } from "./archive.mjs";
import { launchBroker } from "./native/broker/launch.mjs";
import { withWorkspaceLock } from "./workspace.mjs";

/** @param {string[]} args */
export async function launch(args) {
  return withWorkspaceLock(absolute(CAPTURE.directory), (root) => launchWorkspace(root, args));
}

/** @param {string} root @param {string[]} args */
async function launchWorkspace(root, args) {
  requireStorage(root);
  await preflightArchive(root);
  const automation = automationOptions(args);
  if (!automation) throw new Error(messages.errorText("tooling.render_measure.invalid", args.join(" ")));
  const presentMon = await configurePresentMon(root, automation.nativeArgs);
  const directory = mkdtempSync(join(root, CAPTURE.sessionPrefix));
  const results = join(directory, CAPTURE.results);
  const execution = join(directory, CAPTURE.execution);
  const temporary = join(execution, CAPTURE.temporary);
  mkdirSync(results);
  mkdirSync(temporary, { recursive: true });

  const manifest = JSON.parse(readFileSync(absolute(MANIFEST_PATH), "utf8"));
  const measurementManifest = {
    contract: CAPTURE.version,
    product: manifest.version,
    expectedElectron: manifest.devDependencies.electron,
    source: sourceIdentity(),
    startedAt: new Date().toISOString(),
    launch: "local-unpackaged-build-copy",
    automation: { version: AUTOMATION.version, repetitions: automation.repetitions },
    presentMon
  };
  writeJson(results, CAPTURE.manifest, measurementManifest);

  /** @type {{ code?: number | null, signal?: NodeJS.Signals | null, error?: ReturnType<typeof diagnostic>, brokerError?: ReturnType<typeof diagnostic> }} */
  let outcome, broker, brokerStopped = true, status, archived = false, compressionTargetMet = false;
  const previousEnvironment = new Map(STORAGE.temporaryVariables.map((name) => [name, process.env[name]]));
  for (const name of STORAGE.temporaryVariables) process.env[name] = temporary;
  try {
    const nativeDrag = buildDragHelper(results, root);
    writeJson(results, CAPTURE.manifest, { ...measurementManifest, nativeDrag });
    requireStorage(root, results, execution);
    prepareDesktop();
    const { application, verified } = stageApplication(PROJECT_ROOT, execution, results);
    writeJson(results, CAPTURE.startupDiagnostics, { state: "staged", application, execution, verified });
    requireStorage(root, results, execution);
    brokerStopped = process.platform !== "win32";
    broker = await launchBroker(execution, results, presentMon);
    brokerStopped = true;
    outcome = await runApplication(application, directory, execution, results);
  } catch (error) {
    outcome = { error: diagnostic(error) };
    console.error(messages.errorText("tooling.render_measure.unavailable", outcome.error.stack ?? outcome.error.message));
    if (error instanceof Error && error.cause) console.error(error.cause);
  } finally {
    for (const [name, value] of previousEnvironment) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    if (broker) {
      try {
        await broker.stop();
      } catch (error) {
        brokerStopped = false;
        outcome = { ...outcome, brokerError: diagnostic(error) };
      }
    }
    writeJson(results, CAPTURE.processExit, outcome ?? { interrupted: true });
    if (!brokerStopped) writeJson(results, CAPTURE.status, { state: "failed", stage: "native-broker-cleanup", outcome });
    if (!existsSync(join(results, CAPTURE.status))) {
      writeJson(results, CAPTURE.status, { state: "failed", stage: "startup", outcome });
      const startupPath = join(results, CAPTURE.startupDiagnostics);
      const startup = existsSync(startupPath) ? JSON.parse(readFileSync(startupPath, "utf8")) : {};
      writeJson(results, CAPTURE.startupDiagnostics, { ...startup, state: "failed", outcome });
    }
    try {
      if (brokerStopped) rmSync(execution, BUILD_DIRECTORY_REMOVAL);
    } catch (error) {
      writeJson(results, CAPTURE.processExit, { ...outcome, cleanup: diagnostic(error) });
    }
    try {
      analyzeSession(results);
    } catch (error) {
      writeJson(results, CAPTURE.summary, { state: "failed", diagnostic: diagnostic(error) });
    }
    status = JSON.parse(readFileSync(join(results, CAPTURE.status), "utf8"));
    if (brokerStopped) {
      try {
        const archive = await archiveSession(results, directory);
        archived = true;
        compressionTargetMet = archive.targetMet;
        console.log(messages.logText("tooling.render_measure.archive", archive.path));
        console.log(messages.logText("tooling.render_measure.archive_ratio", archive.archiveBytes, archive.originalBytes ?? messages.logText("tooling.render_measure.archive_unknown"), archive.targetMet ? messages.logText("tooling.render_measure.archive_target_met") : messages.logText("tooling.render_measure.archive_target_unmet")));
      } catch (error) {
        console.error(messages.errorText("tooling.render_measure.unavailable", `${results}: ${diagnostic(error).message}`));
      }
    }
  }
  return outcome?.code === 0 && brokerStopped && archived && compressionTargetMet && status?.state === "completed-unverified" ? 0 : 1;
}

/** @param {string} application @param {string} directory @param {string} execution @param {string} results @returns {Promise<{ code?: number | null, signal?: NodeJS.Signals | null, error?: ReturnType<typeof diagnostic> }>} */
async function runApplication(application, directory, execution, results) {
  const executable = electronExecutable();
  const truncated = new Set();
  const append = (name, data) => {
    if (appendBoundedLog(join(results, name), data)) truncated.add(name);
  };
  const control = await openTerminalControl(execution, (text) => {
    append(CONTROL.output, `${text}\n`);
    console.log(text);
  });
  /** @type {NodeJS.ProcessEnv} */
  const env = { ...process.env, ...control.environment, [CAPTURE.environment]: directory, [CAPTURE.executionEnvironment]: execution };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.NODE_OPTIONS;

  process.on("SIGINT", control.cancel);
  process.on("SIGTERM", control.cancel);
  try {
    const child = spawn(executable, [`--${TRACE_TRANSPORT.featureSwitch}=${TRACE_TRANSPORT.featureArgument}`, application, DEVELOPMENT_RESTART.launchArgument], {
      cwd: application,
      env,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: false
    });
    child.stdout.on("data", (chunk) => append(CAPTURE.childStdout, chunk));
    child.stderr.on("data", (chunk) => append(CAPTURE.childStderr, chunk));
    /** @type {{ code?: number | null, signal?: NodeJS.Signals | null, error?: ReturnType<typeof diagnostic> }} */
    const outcome = await new Promise((resolve) => {
      child.once("error", (error) => resolve({ error: diagnostic(error) }));
      child.once("close", (code, signal) => resolve({ code, signal }));
    });
    const stderr = join(results, CAPTURE.childStderr);
    if (existsSync(stderr)) process.stderr.write(readFileSync(stderr));
    return outcome;
  } finally {
    process.removeListener("SIGINT", control.cancel);
    process.removeListener("SIGTERM", control.cancel);
    await control.close();
    writeJson(results, CONTROL.diagnostics, {
      events: control.events,
      truncatedLogs: [...truncated]
    });
  }
}
