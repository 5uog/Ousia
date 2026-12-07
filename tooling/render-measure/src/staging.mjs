/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { BUILD_PATHS } from "../../build/config/paths.mjs";
import { ASSET_PATHS, DEPENDENCY_DIRECTORY, MANIFEST_PATH } from "../../repository/config/paths.mjs";
import { RELEASE_NOTES_PATH } from "../../build/config/packaging.mjs";
import messages from "../../messages/src/catalog.cjs";
import { CAPTURE } from "../config/contract.mjs";
import { writeJson } from "./files.mjs";

function fileHash(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

/** @param {string} source @param {string} execution @param {string} results */
export function stageApplication(source, execution, results) {
  const application = join(execution, CAPTURE.application);
  const manifest = JSON.parse(readFileSync(join(source, MANIFEST_PATH), "utf8"));
  const files = JSON.parse(readFileSync(join(source, BUILD_PATHS.desktopFiles), "utf8"));
  mkdirSync(application, { recursive: true });

  for (const path of [BUILD_PATHS.appOutput, BUILD_PATHS.workerOutput, ASSET_PATHS.applicationIcons, RELEASE_NOTES_PATH]) cpSync(join(source, path), join(application, path), { recursive: true });
  symlinkSync(join(source, DEPENDENCY_DIRECTORY), join(application, DEPENDENCY_DIRECTORY), process.platform === "win32" ? "junction" : "dir");
  cpSync(join(source, CAPTURE.fixtures), join(results, CAPTURE.fixtureDirectory), { recursive: true });

  // A package main outside the application directory is not a portable entry contract, particularly across Windows volumes.
  const entry = pathToFileURL(join(source, CAPTURE.entry)).href;
  writeFileSync(join(application, CAPTURE.stagedEntry), `import ${JSON.stringify(entry)};\n`, "utf8");
  writeJson(application, MANIFEST_PATH, { ...manifest, main: CAPTURE.stagedEntry });

  const verified = [files.main, files.preload, files.splashPreload, files.buildInfo, files.html, files.splash, files.brand].map((file) => {
    const path = join(BUILD_PATHS.appOutput, file);
    const sha256 = fileHash(join(application, path));
    if (sha256 !== fileHash(join(source, path))) throw new Error(messages.errorText("tooling.render_measure.invalid", path));
    return { path, sha256, url: pathToFileURL(join(application, path)).href };
  });
  return { application, verified };
}
