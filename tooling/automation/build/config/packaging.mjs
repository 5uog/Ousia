/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readJson } from "../../../shared/repository/metadata/manifest.mjs";
import { PRODUCT_NAME, RELEASE_SOURCE } from "../../../shared/repository/config/manifest.mjs";
import { BUILD_PATHS, WORKER_LAYOUT } from "./paths.mjs";
import { LICENCE_RESOURCES, PKG_LICENCE } from "./licensing.mjs";
import { NATIVE_SIGNING } from "./native-signing.mjs";
import { MSI_LOCALIZATION } from "./msi.mjs";
import { NSIS_LICENCE_LANGUAGES } from "./nsis.mjs";
import { absolute } from "../../../shared/repository/filesystem/paths.mjs";
import { MANIFEST_PATH, ASSET_PATHS } from "../../../shared/repository/config/paths.mjs";

export const ICON = `${ASSET_PATHS.applicationIcons}/${PRODUCT_NAME}.png`;
export const MIN_ICON_SIZE = 256;

export const DISTRIBUTION_PLATFORMS = Object.freeze(readJson("src/config/app/data/distribution/distribution.json"));

function platformConfiguration(platform) {
  const { rustTargets, targets, label } = platform;
  return { icon: ICON, target: targets.map(({ target }) => ({ target, arch: Object.keys(rustTargets) })), artifactName: RELEASE_SOURCE.artifactNameTemplate.replace("${productName}", PRODUCT_NAME).replace("${label}", label) };
}

const macSigning = !process.env[NATIVE_SIGNING.certificateVariable]?.trim() && !process.env.CSC_NAME ? NATIVE_SIGNING.mac.adHoc : {};

const appId = readJson(BUILD_PATHS.identity).appId;
const releaseVersion = readJson(MANIFEST_PATH).version;
export const RELEASE_NOTES_PATH = `${RELEASE_SOURCE.notesDirectory}/${RELEASE_SOURCE.tagPrefix}${releaseVersion}${RELEASE_SOURCE.notesExtension}`;

const { directory: msiScriptDirectory, ...msiScriptNames } = RELEASE_SOURCE.msiScripts;
export const WINDOWS_PROGRAMS_SCRIPT = readJson(BUILD_PATHS.desktopFiles).windowsProgramsScript;
export const MSI_SCRIPT_PATHS = Object.freeze([...Object.values(msiScriptNames).map((name) => `${msiScriptDirectory}/${name}`), RELEASE_SOURCE.msiCommandTemplate]);

export const BUILD_CONFIG = Object.freeze({
  appId,
  productName: PRODUCT_NAME,
  directories: { output: "dist", buildResources: ASSET_PATHS.applicationIcons },
  asar: true,
  toolsets: { nsis: "2.0.4" },
  fileOptions: {
    files: [`${BUILD_PATHS.appOutput}/**/*`, ICON, MANIFEST_PATH, RELEASE_NOTES_PATH, WINDOWS_PROGRAMS_SCRIPT, ...MSI_SCRIPT_PATHS],
    extraResources: [
      { from: LICENCE_RESOURCES.documents.en, to: LICENCE_RESOURCES.documents.en },
      { from: LICENCE_RESOURCES.documents.ja, to: LICENCE_RESOURCES.documents.ja },
      { from: LICENCE_RESOURCES.notices, to: LICENCE_RESOURCES.noticesDestination },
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
  nsis: {
    include: LICENCE_RESOURCES.nsisInclude,
    installerLanguages: Object.values(NSIS_LICENCE_LANGUAGES).map(({ locale }) => locale),
    multiLanguageInstaller: true,
    oneClick: false,

    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: PRODUCT_NAME
  },
  msi: {
    oneClick: false,
    additionalLightArgs: [`-cultures:${MSI_LOCALIZATION.culture}`, "-loc", absolute(MSI_LOCALIZATION.file)]
  },
  msiProjectCreated: LICENCE_RESOURCES.msiHook,
  pkg: {
    license: LICENCE_RESOURCES.rtf[PKG_LICENCE.templateLanguage],
    productbuild: ["--resources", absolute(PKG_LICENCE.resources)],
    mustClose: [appId],
    scripts: null
  },
  pkgDistributionCreated: PKG_LICENCE.hook,
  appImage: { license: null },
  electronFuses: { runAsNode: false, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: false, enableEmbeddedAsarIntegrityValidation: true, onlyLoadAppFromAsar: true },
  publish: null
});
