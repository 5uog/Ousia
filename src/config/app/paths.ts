/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import files from "./data/desktop-files.json";
import developmentRestart from "./data/development-restart.json";
import identity from "./data/identity.json";
import manifest from "../../../package.json";

export const DEVELOPMENT_RESTART = Object.freeze(developmentRestart);
export const APP_FILES = Object.freeze(files);
export const ICON_DIRECTORY = "resources/application-icons";
export const PRODUCT = Object.freeze({ ...identity, name: manifest.productName });
