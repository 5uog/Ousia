/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import distribution from "../../../app/data/distribution/distribution.json";
import archive from "../../../app/data/distribution/macos-package.json";

export const MAC_UPDATE = Object.freeze({
  extension: `.${distribution.darwin.targets.find(({ target }) => target === "pkg")!.extension}`,
  bundleExtension: ".app",
  translocation: "/AppTranslocation/",
  contents: "Contents",
  metadata: "Info.plist",
  executables: "MacOS",
  expansionDirectory: "expanded",
  plist: {
    command: "/usr/bin/plutil",
    args: ["-convert", "json", "-o", "-"]
  },
  archive,
  copy: "/usr/bin/ditto",
  signature: {
    command: "/usr/bin/codesign",
    args: ["--verify", "--deep", "--strict"]
  }
});
