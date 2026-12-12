/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readJson } from "../../../shared/repository/metadata/manifest.mjs";
import { ASSET_PATHS } from "../../../shared/repository/config/paths.mjs";
import { BUILD_PATHS } from "./paths.mjs";

const manifest = readJson(BUILD_PATHS.soundManifest);

export const SOUND_ASSETS = Object.freeze({ directory: manifest.directory, source: `${ASSET_PATHS.directory}/${manifest.directory}`, filenames: Object.values(manifest.sources).flatMap((sources) => Object.keys(sources).map((id) => `${id}${manifest.extension}`)) });
export const SOUND_WAVE_PROFILE = Object.freeze({ channels: 1, sampleRate: 44100, bits: 16 });
