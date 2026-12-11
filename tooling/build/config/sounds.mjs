/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readJson } from "../../repository/src/metadata/manifest.mjs";
import { ASSET_PATHS } from "../../repository/config/paths.mjs";

import { BUILD_PATHS } from "./paths.mjs";

const manifest = readJson(BUILD_PATHS.soundManifest);

export const SOUND_ASSETS = Object.freeze({ directory: manifest.directory, source: `${ASSET_PATHS.directory}/${manifest.directory}`, filenames: Object.values(manifest.sources).flatMap((sources) => Object.keys(sources).map((id) => `${id}${manifest.extension}`)) });
export const WAV_STRUCTURE = Object.freeze({ riff: "RIFF", wave: "WAVE", format: "fmt ", data: "data", typeBytes: 4, headerBytes: 12, chunkHeaderBytes: 8, chunkAlignment: 2, formatBytes: 16, pcm: 1, channels: 1, sampleRate: 44100, bits: 16, byteBits: 8, encodingOffset: 0, channelsOffset: 2, sampleRateOffset: 4, byteRateOffset: 8, alignmentOffset: 12, bitsOffset: 14 });
