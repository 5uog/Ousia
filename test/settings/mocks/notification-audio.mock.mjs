/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export function createAudioMock() {
  const instances = [];

  class MockAudio {
    constructor() {
      instances.push(this);
    }

    play() {
      return new Promise((_resolve, reject) => {
        this.reject = reject;
      });
    }

    pause() {
      this.paused = true;
    }

    removeAttribute(name) {
      delete this[name];
    }

    load() {
      this.released = true;
    }
  }

  return { Audio: MockAudio, instances };
}
