/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import distribution from "../../../app/data/distribution/distribution.json";
import { RELEASE_SOURCE } from "../release";

export const NSIS_UPDATE = Object.freeze({
  extension: `.${distribution.win32.targets.find(({ target }) => target === "nsis")!.extension}`,
  uninstallerTemplate: RELEASE_SOURCE.nsisUninstallerTemplate,
  arguments: ["--updated", "/S"],
  restartArgument: "--force-run"
});
