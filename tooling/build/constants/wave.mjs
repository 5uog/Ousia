/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const WAV_STRUCTURE = Object.freeze({ riff: "RIFF", wave: "WAVE", format: "fmt ", data: "data", typeBytes: 4, headerBytes: 12, chunkHeaderBytes: 8, chunkAlignment: 2, formatBytes: 16, pcm: 1, byteBits: 8, encodingOffset: 0, channelsOffset: 2, sampleRateOffset: 4, byteRateOffset: 8, alignmentOffset: 12, bitsOffset: 14 });
