/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEPENDENCY_DIRECTORY, SVG_ASSET_PATH, TEST_ROOT } from "../../../shared/repository/config/paths.mjs";
import { readJson } from "../../../shared/repository/metadata/manifest.mjs";

const rendererLayout = readJson("tooling/automation/build/config/data/renderer.json");
const desktopFilesPath = "src/config/app/data/desktop-files.json";
const desktopFiles = readJson(desktopFilesPath);
const buildDirectory = rendererLayout.directory;
const worker = readJson("src/config/runtime/data/layout.json");

export const RENDERER_TARGET = rendererLayout.target;

export const DEVELOPMENT_RESTART = Object.freeze(readJson("src/config/app/data/development-restart.json"));

export const WORKER_LAYOUT = Object.freeze({ compatibilityExecutable: "ousia-compatibility", executable: worker.executable, resourceDirectory: worker.directory, compatibilityTimeout: 120000, metadataMaxBufferBytes: 16 * 1024 * 1024 });
export const BUILD_PATHS = Object.freeze({ artifacts: buildDirectory, source: "src", config: "tsconfig.json", main: "src/app/startup/electron.ts", preload: "src/preload/bridge.ts", splashPreload: "src/preload/splash.ts", splashRenderer: "src/ui/shell/splash.tsx", renderer: "src/ui/shell/desktop/renderer.tsx", document: "src/ui/shell/document.tsx", styles: "src/ui/styles", styleDefinitions: "src/config/ui/styles", desktopFiles: desktopFilesPath, assetManifest: "src/config/app/data/assets.json", soundManifest: "src/config/app/data/sounds.json", identity: "src/config/app/data/identity.json", assets: SVG_ASSET_PATH, native: "engine/Cargo.toml", nativeLock: "engine/Cargo.lock", rendererInput: `${buildDirectory}/${rendererLayout.input}`, appOutput: `${buildDirectory}/${rendererLayout.output}`, builderConfiguration: `${buildDirectory}/electron-builder.json`, mainOutput: `${buildDirectory}/${rendererLayout.output}/${desktopFiles.main}`, compatibilityOutput: `${buildDirectory}/compatibility`, workerOutput: `${buildDirectory}/${worker.directory}`, distributionReport: `${buildDirectory}/distribution.json`, runtimeTest: `${TEST_ROOT}/electron/runtime.test.cjs` });

export const BUILD_METADATA = Object.freeze({ indentation: 2, dependencyReport: `${BUILD_PATHS.compatibilityOutput}/dependencies.json` });

export const BUILD_DOCUMENT = Object.freeze({ temporaryScope: "documents", output: "document.cjs" });
export const ELECTRON_DEPENDENCY = Object.freeze({ directory: `${DEPENDENCY_DIRECTORY}/electron`, installer: "install-electron" });

export const BUILD_DIRECTORY_REMOVAL = Object.freeze({ recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
