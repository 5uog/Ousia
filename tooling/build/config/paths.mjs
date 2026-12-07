/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ASSET_PATHS, DEPENDENCY_DIRECTORY, SVG_ASSET_PATH, TEST_ROOT } from "../../repository/config/paths.mjs";
import { readJson } from "../../repository/src/manifest.mjs";

const rendererLayout = readJson("tooling/build/config/data/renderer.json");
const desktopFilesPath = "src/config/app/data/desktop-files.json";
const desktopFiles = readJson(desktopFilesPath);
const buildDirectory = rendererLayout.directory;
const worker = readJson("src/config/runtime/data/layout.json");

export const DEVELOPMENT_RESTART = Object.freeze(readJson("src/config/app/data/development-restart.json"));

export const WORKER_LAYOUT = Object.freeze({ cargoCommand: "cargo", cargoEnvironment: "CARGO", compatibilityExecutable: "ousia-compatibility", executable: worker.executable, resourceDirectory: worker.directory, compatibilityTimeout: 120000, metadataMaxBufferBytes: 16 * 1024 * 1024 });
export const BUILD_PATHS = Object.freeze({ source: "src", config: "tsconfig.json", main: "src/app/startup/electron.ts", preload: "src/preload/bridge.ts", splashPreload: "src/preload/splash.ts", splashRenderer: "src/ui/shell/splash.tsx", renderer: "src/ui/shell/desktop/renderer.tsx", document: "src/ui/shell/document.tsx", styles: "src/ui/styles", desktopFiles: desktopFilesPath, assetManifest: "src/config/app/data/assets.json", identity: "src/config/app/data/identity.json", assets: SVG_ASSET_PATH, assetSource: ASSET_PATHS.directory, native: "engine/Cargo.toml", nativeLock: "engine/Cargo.lock", rendererInput: `${buildDirectory}/${rendererLayout.input}`, appOutput: `${buildDirectory}/${rendererLayout.output}`, builderConfiguration: `${buildDirectory}/electron-builder.json`, mainOutput: `${buildDirectory}/${rendererLayout.output}/${desktopFiles.main}`, compatibilityOutput: `${buildDirectory}/compatibility`, workerOutput: `${buildDirectory}/${worker.directory}`, distributionReport: `${buildDirectory}/distribution.json`, runtimeTest: `${TEST_ROOT}/electron/runtime.test.cjs` });

export const RELEASE_WORKFLOW = Object.freeze({ input: `${buildDirectory}/release-input`, signed: `${buildDirectory}/release-signed`, inputPrefix: "release-input-", signingKeyVariable: "OUSIA_UPDATE_SIGNING_KEY", publishVariable: "PUBLISH_RELEASE", repositoryVariable: "GITHUB_REPOSITORY", revisionVariable: "GITHUB_SHA", revisionPattern: /^[a-f0-9]{40}$/u, notesScope: "release-notes", notesFile: "notes.md" });

export const BUILD_DOCUMENT = Object.freeze({ temporaryScope: "documents", output: "document.cjs" });
export const ELECTRON_DEPENDENCY = Object.freeze({ directory: `${DEPENDENCY_DIRECTORY}/electron`, installer: "install-electron" });

export const LINUX_ELECTRON_SANDBOX = Object.freeze({ filename: "chrome-sandbox", owner: 0, group: 0, mode: 0o4755, permissionMask: 0o7777, privilegeCommand: "sudo" });

export const BUILD_DIRECTORY_REMOVAL = Object.freeze({ recursive: true, force: true, maxRetries: 5, retryDelay: 200 });

export const BUILD_PROCESS_POLICY = Object.freeze({
  command: "powershell.exe",
  args: ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command"],
  queryScript: "tooling/build/scripts/powershell/windows-process-inventory.ps1",
  timeoutMs: 10000,
  restartWaitMs: 15000,
  restartPollMs: 250,
  electronExecutables: { win32: `${DEPENDENCY_DIRECTORY}/electron/dist/electron.exe`, darwin: `${DEPENDENCY_DIRECTORY}/electron/dist/Electron.app/Contents/MacOS/Electron`, linux: `${DEPENDENCY_DIRECTORY}/electron/dist/electron` },
  macInventory: {
    command: "ps",
    args: ["-ww", "-axo", "comm="]
  },
  linuxInventory: "/proc"
});
