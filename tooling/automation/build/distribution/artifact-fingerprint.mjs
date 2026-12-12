/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createHash } from "node:crypto";
import { createReadStream, statSync } from "node:fs";
import { ARTIFACT_DIGEST } from "../config/release.mjs";
import { requirePath, displayProjectPath } from "../../../shared/repository/filesystem/paths.mjs";
import messages from "../../../shared/messages/catalog.cjs";

export async function artifactFingerprint(file, { allowEmpty = false } = {}) {
  const path = requirePath(file);
  const stats = statSync(path);
  if (!stats.isFile() || (!allowEmpty && stats.size <= 0)) throw new Error(messages.errorText("tooling.build.update_artifact", displayProjectPath(file)));

  const hash = createHash(ARTIFACT_DIGEST.algorithm);
  for await (const chunk of createReadStream(path)) hash.update(chunk);

  return { file, size: stats.size, sha256: hash.digest(ARTIFACT_DIGEST.encoding) };
}
