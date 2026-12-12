/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ApplicationFailure } from "../fixtures/settings/diagnostics.fixture.mjs";

/** @param {typeof import("../fixtures/settings/theme/presets-and-background.fixture.mjs").presetsAndBackgroundCases.settingsThemeBackgroundGif} samples */
export function createBackgroundGifMock(samples) {
  let decoderClosed = 0;
  let imageClosed = 0;
  let failFrame = false;
  const transferRequests = [];

  class Decoder {
    static async isTypeSupported() {
      return true;
    }
    constructor({ data, transfer }) {
      transferRequests.push({ data, transfer });
      structuredClone(data, { transfer });
      this.tracks = { ready: Promise.resolve(), selectedTrack: samples.selectedTrack() };
      this.completed = Promise.resolve();
    }
    async decode() {
      return {
        complete: samples.complete,
        image: {
          displayWidth: samples.displayWidth,
          displayHeight: samples.displayHeight,
          duration: samples.duration,
          close: () => {
            imageClosed += 1;
          }
        }
      };
    }
    close() {
      decoderClosed += 1;
    }
  }

  async function createImageBitmap() {
    if (failFrame) throw new ApplicationFailure(samples.applicationFailure());
    return {
      close() {}
    };
  }

  return {
    Decoder,
    createImageBitmap,
    transferRequests,
    get decoderClosed() {
      return decoderClosed;
    },
    get imageClosed() {
      return imageClosed;
    },
    rejectFrame() {
      failFrame = true;
    }
  };
}
