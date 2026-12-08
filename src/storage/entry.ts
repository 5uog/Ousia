/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createBackup } from "./backup/snapshot";
import { join } from "node:path";
import { SETTING_KEYS, STORAGE_PATHS } from "../config/storage/paths";
import queries from "../config/storage/data/queries.json";
import { transaction } from "./database/transaction";
import { openDatabase } from "./database/connection";
import { createSettings } from "./settings/values";
import { createAppearanceSettings } from "./settings/appearance";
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
    const initialRoot = typeof configured === "string" ? configured : configured === undefined ? join(directory, STORAGE_PATHS.files) : invalidFile();
    let root = layout(initialRoot, configured === undefined);
    const files = createCatalog(database, () => root);
    const appearance = createAppearanceSettings(database, settings, files);
    const jobs = createJobStore(database, files, () => root);
    let recovered = false;

    function recover() {
      if (recovered) return;

      files.recover();
      appearance.recover();
      jobs.recover();

      if (settings.read(SETTING_KEYS.resetPending) === true) {
        const destination = layout(join(directory, STORAGE_PATHS.files), true);
        transaction(database, () => {
          settings.write(SETTING_KEYS.fileRoot, destination);
          database.prepare(queries.deleteSetting).run(SETTING_KEYS.resetPending);
        });
        root = destination;
      } else if (configured === undefined) settings.write(SETTING_KEYS.fileRoot, root);
      recovered = true;
    }

    if (!options.deferRecovery) recover();
    let closed = false;

    return {
      settings,
      appearance,
      recover,
      files,
      jobs,
      icons: createIconSettings(settings, files),
      fileRoot: () => root,
      backup() {
        if (closed || !recovered || settings.read(SETTING_KEYS.resetPending) === true) throw new ApplicationFailure({ id: "error.storage.backup" });

        return createBackup(database, files, root, join(directory, STORAGE_PATHS.backups));
      },
      relocate(selectedParent: string) {
        if (jobs.active().length) throw new ApplicationFailure({ id: "error.job.relocation" });
        return relocateFiles(files, root, selectedParent, (destination) => {
          settings.write(SETTING_KEYS.fileRoot, destination);
          root = destination;
        });
      },
      reset() {
        if (jobs.active().length) throw new ApplicationFailure({ id: "error.debug.reset.active" });

        // A reset can remove a registered object even if its contents are corrupt.
        transaction(database, () => {
          const records = [...files.list(), ...files.pending()];

          database.prepare(queries.resetJobs).run();
          database.prepare(queries.resetSettings).run(SETTING_KEYS.fileRoot);

          for (const file of records) files.scheduleDeletion(file);
          settings.write(SETTING_KEYS.resetPending, true);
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

export { checkCapacity, hashFile, flushPath, flushDirectory } from "./files/filesystem";
export { restoreBackup } from "./backup/restore";
export type { Settings } from "./settings/values";
