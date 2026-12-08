/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { mkdtempSync, rmSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { STORAGE_PATHS } from "../../config/storage/paths";
import { ApplicationFailure, diagnosticOf } from "../../config/shared/messages/failure";
import type { Catalog } from "./catalog";
import { checkCapacity, directory, flushDirectory, invalidFile, layout, verifiedCopy } from "./filesystem";

function inside(root: string, path: string): boolean {
  const difference = relative(root, path);
  return difference === "" || (difference !== ".." && !difference.startsWith(`..${sep}`) && !isAbsolute(difference));
}

export function relocateFiles(files: Catalog, root: string, selectedParent: string, activate: (destination: string) => void): string {
  let candidate: string | undefined;
  let activationStarted = false;

  try {
    // All catalogue operations are synchronous and owned by the main process. No writer can interleave here.
    files.recover();
    const parent = directory(selectedParent, false);
    if (inside(root, parent)) invalidFile(parent);

    const records = files.list();
    const required = records.reduce((sum, file) => sum + BigInt(file.size_bytes), 0n);

    checkCapacity(parent, required);

    candidate = mkdtempSync(join(parent, STORAGE_PATHS.relocationPrefix));
    const destination = layout(candidate, true);

    for (const file of records) verifiedCopy(join(root, file.relative_path), join(destination, file.relative_path), file);

    flushDirectory(join(destination, STORAGE_PATHS.objects));
    flushDirectory(destination);
    flushDirectory(parent);
    // Commit the root pointer only after all copies have been verified. Preserve the original tree.
    activationStarted = true;
    activate(destination);
    return destination;
  } catch (error) {
    if (candidate && !activationStarted) {
      try {
        rmSync(candidate, { recursive: true, force: true });
      } catch {
        // Preserve the original failure; an incomplete copy is never activated.
      }
    }
    if (error instanceof ApplicationFailure) throw error;
    throw new ApplicationFailure({ id: "error.storage.relocation" }, diagnosticOf(error));
  }
}
