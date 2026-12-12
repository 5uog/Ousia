/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync, copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { SOUND_ASSETS, SOUND_WAVE_PROFILE } from "../../config/sounds.mjs";
import { WAV_STRUCTURE } from "../../constants/wave.mjs";
import { requirePath } from "../../../repository/src/filesystem/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";

/** @param {Buffer} bytes */
export function validSound(bytes) {
  const wave = WAV_STRUCTURE;
  const profile = SOUND_WAVE_PROFILE;
  const type = (offset) => bytes.toString("ascii", offset, offset + wave.typeBytes);

  if (bytes.length < wave.headerBytes || type(0) !== wave.riff || type(wave.chunkHeaderBytes) !== wave.wave || bytes.readUInt32LE(wave.typeBytes) !== bytes.length - wave.chunkHeaderBytes) return false;

  let format = false;
  let data = false;
  /** @type {number} */
  let offset = wave.headerBytes;
  const alignment = profile.channels * profile.bits / wave.byteBits;

  while (offset + wave.chunkHeaderBytes <= bytes.length) {
    const kind = type(offset);
    const size = bytes.readUInt32LE(offset + wave.typeBytes);
    const start = offset + wave.chunkHeaderBytes;
    const end = start + size;
    const next = end + size % wave.chunkAlignment;
    if (next > bytes.length) return false;

    if (kind === wave.format) {
      if (format || size < wave.formatBytes) return false;

      format = bytes.readUInt16LE(start + wave.encodingOffset) === wave.pcm && bytes.readUInt16LE(start + wave.channelsOffset) === profile.channels && bytes.readUInt32LE(start + wave.sampleRateOffset) === profile.sampleRate && bytes.readUInt32LE(start + wave.byteRateOffset) === profile.sampleRate * alignment && bytes.readUInt16LE(start + wave.alignmentOffset) === alignment && bytes.readUInt16LE(start + wave.bitsOffset) === profile.bits;
      if (!format) return false;
    } else if (kind === wave.data) {
      if (data || !format || size === 0 || size % alignment !== 0) return false;

      data = true;
    }

    offset = next;
  }

  return format && data && offset === bytes.length;
}

/** @param {string} [assets] */
export function verifySoundAssets(assets) {
  for (const name of SOUND_ASSETS.filenames) {
    const path = `${SOUND_ASSETS.source}/${name}`;
    const bytes = readFileSync(requirePath(path));
    if (!validSound(bytes)) throw new Error(messages.errorText("tooling.build.sound.invalid", path));

    if (assets !== undefined) {
      const target = join(assets, SOUND_ASSETS.directory, name);
      if (!bytes.equals(readFileSync(target))) throw new Error(messages.errorText("tooling.build.sound.copy", target));
    }
  }
}

/** @param {string} assets */
export function copySoundAssets(assets) {
  const destination = join(assets, SOUND_ASSETS.directory);

  verifySoundAssets();
  mkdirSync(destination, { recursive: true });

  for (const name of SOUND_ASSETS.filenames) {
    const source = requirePath(`${SOUND_ASSETS.source}/${name}`);
    const target = join(destination, name);
    copyFileSync(source, target);
  }

  verifySoundAssets(assets);
}
