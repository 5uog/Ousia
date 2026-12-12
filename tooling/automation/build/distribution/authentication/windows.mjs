/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync, readdirSync } from "node:fs";
import { extname, join } from "node:path";
import { NATIVE_SIGNING } from "../../config/native-signing.mjs";
import { requirePath, displayProjectPath } from "../../../../shared/repository/filesystem/paths.mjs";
import { run } from "../../../../shared/repository/execution/process.mjs";
import messages from "../../../../shared/messages/catalog.cjs";

function executableFiles(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...executableFiles(path));
    else if (entry.isFile() && NATIVE_SIGNING.windows.extensions.includes(extname(entry.name).toLowerCase())) files.push(path);
  }
  return files;
}

/** @param {ReturnType<import("../distribution.mjs").distribution>} target */
export function verifyWindowsAuthentication(target, policy, execute = run) {
  const config = NATIVE_SIGNING.windows;
  const owned = [target.executable, target.worker, ...target.installers].map(requirePath);
  const files = [...new Set([...owned, ...executableFiles(requirePath(target.directory))])];
  const query = readFileSync(requirePath(config.query), "utf8");
  const result = execute(config.command, [...config.arguments, query], { encoding: "utf8", stdio: "pipe", input: JSON.stringify(files) });
  const records = JSON.parse(result.stdout);
  if (!Array.isArray(records) || records.length !== files.length) throw new Error(messages.errorText("tooling.build.native_signing_invalid", target.platform));

  for (const file of files) {
    const matches = records.filter((record) => record?.path === file);
    const record = matches[0];
    if (matches.length !== 1 || record.status !== config.status || record.type !== config.signatureType || record.timestamp !== true || typeof record.thumbprint !== "string" || !config.thumbprint.test(record.thumbprint) || (owned.includes(file) && record.thumbprint.toUpperCase() !== policy.thumbprint)) throw new Error(messages.errorText("tooling.build.native_signature_invalid", displayProjectPath(file)));
  }
}
