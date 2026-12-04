/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PRODUCT_NAME, readJson } from "../../repository/src/manifest.mjs";
import { buildNumber } from "../src/build-info.mjs";
import { BUILD_PATHS, WORKER_LAYOUT } from "./paths.mjs";
import { MANIFEST_PATH, ASSET_PATHS } from "../../repository/config/paths.mjs";

export const ICON = `${ASSET_PATHS.applicationIcons}/${PRODUCT_NAME}.png`;
export const MIN_ICON_SIZE = 256;

export const DISTRIBUTION_PLATFORMS = Object.freeze({
  win32: {
    key: "win",
    label: "Windows",
    rustTargets: { x64: "x86_64-pc-windows-msvc" },
    targets: [
      { target: "nsis", extension: "exe" },
      { target: "msi", extension: "msi" }
    ]
  },
  darwin: {
    key: "mac",
    label: "macOS",
    rustTargets: { x64: "x86_64-apple-darwin", arm64: "aarch64-apple-darwin" },
    targets: [
      { target: "dmg", extension: "dmg" }
    ]
  },
  linux: {
    key: "linux",
    label: "Linux",
    rustTargets: { x64: "x86_64-unknown-linux-gnu", arm64: "aarch64-unknown-linux-gnu" },
    targets: [
      { target: "AppImage", extension: "AppImage" }
    ]
  }
});

function platformConfiguration(platform) {
  const { rustTargets, targets, label } = platform;
  return { icon: ICON, target: targets.map(({ target }) => ({ target, arch: Object.keys(rustTargets) })), artifactName: `${PRODUCT_NAME}-\${version}-${label}-\${arch}.\${ext}` };
}

const macSigning = !process.env.CSC_LINK && !process.env.CSC_NAME ? {
  sign: { identity: "-", hardenedRuntime: false },
  notarize: false
} : {};

const number = buildNumber();

export const BUILD_CONFIG = Object.freeze({
  ...(number === null ? {} : { buildNumber: number }),
  appId: readJson(BUILD_PATHS.identity).appId,
  productName: PRODUCT_NAME,
  directories: { output: "dist", buildResources: ASSET_PATHS.applicationIcons },
  asar: true,
  toolsets: { nsis: "2.0.4" },
  fileOptions: {
    files: [`${BUILD_PATHS.appOutput}/**/*`, ICON, MANIFEST_PATH],
    extraResources: [
      {
        from: BUILD_PATHS.workerOutput,
        to: WORKER_LAYOUT.resourceDirectory,
        filter: [WORKER_LAYOUT.executable, `${WORKER_LAYOUT.executable}.exe`]
      }
    ]
  },
  win: platformConfiguration(DISTRIBUTION_PLATFORMS.win32),
  mac: { ...platformConfiguration(DISTRIBUTION_PLATFORMS.darwin), category: "public.app-category.finance", ...macSigning },
  linux: { ...platformConfiguration(DISTRIBUTION_PLATFORMS.linux), category: "Finance", executableName: readJson(MANIFEST_PATH).name },
  nsis: { oneClick: false, allowToChangeInstallationDirectory: true, createDesktopShortcut: true, createStartMenuShortcut: true, shortcutName: PRODUCT_NAME },
  electronFuses: { runAsNode: false, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: false, enableEmbeddedAsarIntegrityValidation: true, onlyLoadAppFromAsar: true },
  publish: null
});
