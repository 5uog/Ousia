/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { STORAGE_PATHS } from "../config/storage/paths";
import { openDatabase } from "./database";
import { createSettings } from "./settings";

export function openStorage(directory: string) {
  const database = openDatabase(join(directory, STORAGE_PATHS.database));
  const settings = createSettings(database);
  let closed = false;
  return {
    settings,
    close() {
      if (closed) return;
      database.close();
      closed = true;
    }
  };
}
export type Storage = ReturnType<typeof openStorage>;
