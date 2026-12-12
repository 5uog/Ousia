/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { posix } from "node:path";
import { readJson } from "../../repository/src/metadata/manifest.mjs";
import { BUILD_PATHS } from "./paths.mjs";

const contract = readJson("src/config/app/data/licensing.json");
const directory = posix.join(BUILD_PATHS.artifacts, contract.directory);

export const LICENCE_RESOURCES = Object.freeze({
  directory,
  revision: contract.revision,
  receipt: contract.receipt,
  documents: Object.fromEntries(Object.entries(contract.documents).map(([language, file]) => [language, posix.join(contract.directory, file)])),
  rtf: { en: posix.join(directory, "agreement-en.rtf"), ja: posix.join(directory, "agreement-ja.rtf") },
  nsisInclude: posix.join(directory, "licence.nsh"),
  appImageMarker: posix.join(directory, "appimage-licence-ready"),
  notices: posix.join(directory, "THIRD-PARTY-NOTICES.txt"),
  noticesDestination: posix.join(contract.directory, "THIRD-PARTY-NOTICES.txt"),
  msiHook: "./tooling/build/src/distribution/licensing/msi.mjs"
});

const templates = "tooling/build/src/distribution/licensing/templates";

export const LICENCE_TEMPLATES = Object.freeze({
  appImage: posix.join(templates, "bash", "assent.sh.in"),
  nsis: posix.join(templates, "nsis", "assent.nsh.in"),
  pkg: posix.join(templates, "pkg", "license.xml.in"),
  msi: {
    properties: posix.join(templates, "wix", "properties.wxs.in"),
    receipt: posix.join(templates, "wix", "receipt.wxs.in"),

    dialogs: posix.join(templates, "wix", "dialogs.wxs.in"),
    scopeBack: posix.join(templates, "wix", "scope-back.wxs.in"),

    localization: posix.join(templates, "wix", "localization.wxl.in")
  }
});

export const LICENCE_LABELS = Object.freeze(Object.fromEntries(Object.keys(contract.documents).map((language) => [language, readJson(`src/config/ui/data/ui-${language}.json`)])));

export const PKG_LICENCE = Object.freeze({ resources: posix.join(directory, "pkg-resources"), filename: "License.rtf", localizationSuffix: ".lproj", mimeType: "text/rtf", templateLanguage: "en", hook: "./tooling/build/src/distribution/licensing/pkg.mjs", archive: readJson("src/config/app/data/distribution/macos-package.json") });

export const APPIMAGE_LICENCE = Object.freeze({
  dialogDirectory: "/usr/bin",
  documentDirectory: "resources",
  dimensions: {
    graphical: { width: 760, height: 580 },
    text: { rows: 30, columns: 80 },
    menu: { rows: 15, columns: 65 }
  },
  launcherAnchor: "if [ -z \"$APPIMAGE_EXIT_AFTER_INSTALL\" ] ; then\n  trap atexit EXIT\nfi",
  routing: {
    packageName: "app-builder-lib",
    module: ["dist", "targets", "linux", "appimage", "appImageUtil.js"],
    preload: "preload",
    anchor: "const appRunContent = generateAppRunScript(finalConfig)"
  }
});

export const RTF = Object.freeze({ header: "{\\rtf1\\ansi\\ansicpg1252\\uc1 ", footer: "}", paragraph: "\\par\n", signedBoundary: 0x8000, codeUnitRange: 0x10000, asciiLimit: 0x7f });

export const NOTICE_FILENAME = /^(?:licen[cs]e|copying|notice|copyright)(?:[._-].*)?$/iu;
