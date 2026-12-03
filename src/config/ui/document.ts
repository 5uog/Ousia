/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import files from "../app/data/desktop-files.json";
export const ROOT_ID = "root";
export const VIEWPORT = "width=device-width, initial-scale=1";
const POLICY = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; base-uri 'none'; form-action 'none'; object-src 'none'; frame-src 'none'";
export const DOCUMENTS = [
  {
    output: files.html,
    styles: [files.theme, files.chrome, files.controls, files.logs],
    policy: POLICY
  }
] as const;
