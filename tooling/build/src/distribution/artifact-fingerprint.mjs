/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createHash } from "node:crypto";
import { createReadStream, statSync } from "node:fs";
import { requirePath } from "../../../repository/src/filesystem/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";

export async function artifactFingerprint(file) {
  const path = requirePath(file);
  const stats = statSync(path);
  if (!stats.isFile() || stats.size <= 0) throw new Error(messages.errorText("tooling.build.update_artifact", file));

  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);

  return { file, size: stats.size, sha256: hash.digest("hex") };
}
