/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PRODUCT_NAME, readJson } from "../../repository/src/manifest.mjs";
import { BUILD_PATHS } from "./paths.mjs";
import { MANIFEST_PATH, ASSET_PATHS } from "../../repository/config/paths.mjs";

export const ICON = `${ASSET_PATHS.applicationIcons}/${PRODUCT_NAME}.png`;
export const MIN_ICON_SIZE = 256;

export const BUILD_CONFIG = Object.freeze({
  appId: readJson("src/config/app/data/identity.json").appId,
  productName: PRODUCT_NAME,
  directories: { output: "dist", buildResources: ASSET_PATHS.applicationIcons },
  asar: true,
  toolsets: { nsis: "2.0.4" },
  fileOptions: {
    files: [`${BUILD_PATHS.appOutput}/**/*`, ICON, MANIFEST_PATH]
  },
  win: {
    icon: ICON,
    target: [
      {
        target: "nsis",
        arch: ["x64"]
      }
    ],
    artifactName: `${PRODUCT_NAME}-\${version}-Windows-\${arch}.\${ext}`
  },
  nsis: { oneClick: false, allowToChangeInstallationDirectory: true, createDesktopShortcut: true, createStartMenuShortcut: true, shortcutName: PRODUCT_NAME, readJson },
  electronFuses: { runAsNode: false, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: false, enableEmbeddedAsarIntegrityValidation: true, onlyLoadAppFromAsar: true },
  publish: null
});

export const INSTALLER_ARGS = Object.freeze(["--win", "--x64", "--publish", "never"]);

export const PACKAGED_RESOURCES = `${BUILD_CONFIG.directories.output}/win-unpacked/resources`;
