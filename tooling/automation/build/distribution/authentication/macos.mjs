/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { dirname } from "node:path";
import { NATIVE_SIGNING } from "../../config/native-signing.mjs";
import { requirePath, displayProjectPath } from "../../../../shared/repository/filesystem/paths.mjs";
import { run } from "../../../../shared/repository/execution/process.mjs";
import messages from "../../../../shared/messages/catalog.cjs";

/** @param {ReturnType<import("../distribution.mjs").distribution>} target */
export function verifyMacAuthentication(target, policy, execute = run) {
  const { codesign, installer, assessment, staple, locale } = NATIVE_SIGNING.mac;
  const app = requirePath(dirname(dirname(target.resources)));
  const worker = requirePath(target.worker);
  const requirement = `-R=${codesign.requirement}${JSON.stringify(policy.team)} and ${codesign.subject}${JSON.stringify(policy.application)}`;

  execute(codesign.command, [...codesign.verify, codesign.deep, app]);
  for (const file of [app, worker]) execute(codesign.command, [...codesign.verify, requirement, file]);
  execute(assessment.command, [...assessment.execute, app]);
  execute(staple.command, [...staple.verify, app]);

  for (const file of target.installers.map(requirePath)) {
    const { stdout } = execute(installer.command, [...installer.verify, file], {
      encoding: "utf8",
      stdio: "pipe",
      env: { ...process.env, ...locale }
    });
    const leaf = stdout.split(/\r?\n/u).find((line) => installer.leaf.test(line));
    if (leaf?.replace(installer.leaf, "").trim() !== policy.installer) throw new Error(messages.errorText("tooling.build.native_signature_invalid", displayProjectPath(file)));

    execute(assessment.command, [...assessment.install, file]);
    execute(staple.command, [...staple.verify, file]);
  }
}
