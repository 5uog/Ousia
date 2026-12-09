/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import distribution from "../../../app/data/distribution/distribution.json";

export const MAC_UPDATE = Object.freeze({
  extension: `.${distribution.darwin.targets.find(({ target }) => target === "dmg")!.extension}`,
  bundleExtension: ".app",
  translocation: "/AppTranslocation/",
  contents: "Contents",
  metadata: "Info.plist",
  executables: "MacOS",
  mountDirectory: "mount",
  plist: {
    command: "/usr/bin/plutil",
    args: ["-convert", "json", "-o", "-"]
  },
  image: {
    command: "/usr/bin/hdiutil",
    attach: ["attach", "-readonly", "-nobrowse", "-noautoopen", "-mountpoint"],
    detach: "detach",
    transportResponse: "Y\n"
  },
  copy: "/usr/bin/ditto",
  signature: {
    command: "/usr/bin/codesign",
    args: ["--verify", "--deep", "--strict"]
  }
});
