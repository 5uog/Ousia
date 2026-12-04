/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { SETTING_KEYS, STORAGE_PATHS } from "../config/storage/paths";
import { openDatabase } from "./database/connection";
import { createSettings } from "./settings/values";
import { createIconSettings } from "./settings/icons";
import { createCatalog } from "./files/catalog";
import { relocateFiles } from "./files/relocation";
import { createJobStore } from "./jobs/store";
import { ApplicationFailure } from "../config/shared/messages/failure";
import { invalidFile, layout } from "./files/filesystem";

export function openStorage(directory: string, options: {
  deferRecovery?: boolean
} = {}) {
  const database = openDatabase(join(directory, STORAGE_PATHS.database));
  const settings = createSettings(database);
  try {
    const configured = settings.read(SETTING_KEYS.fileRoot);
    if (configured !== undefined && typeof configured !== "string") invalidFile();
    let root = layout(configured ?? join(directory, STORAGE_PATHS.files), configured === undefined);
    const files = createCatalog(database, () => root);
    const jobs = createJobStore(database, files, () => root);
    let recovered = false;

    function recover() {
      if (recovered) return;

      files.recover();
      jobs.recover();
      if (configured === undefined) settings.write(SETTING_KEYS.fileRoot, root);
      recovered = true;
    }

    if (!options.deferRecovery) recover();
    let closed = false;

    return {
      settings,
      recover,
      files,
      jobs,
      icons: createIconSettings(settings, files),
      fileRoot: () => root,
      relocate(selectedParent: string) {
        if (jobs.active().length) throw new ApplicationFailure({ id: "error.job.relocation" });
        return relocateFiles(files, root, selectedParent, (destination) => {
          settings.write(SETTING_KEYS.fileRoot, destination);
          root = destination;
        });
      },
      close() {
        if (closed) return;

        database.close();
        closed = true;
      }
    };
  } catch (error) {
    database.close();
    throw error;
  }
}

export type Storage = ReturnType<typeof openStorage>;
