/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/** @param {{initialReducedMotion: boolean, canvasWidth: number, canvasHeight: number, metadata: {width: number, height: number, frameCount: number}, tracks: {selectedTrack: {repetitionCount: number}}, frameDuration: number}} options */
export function createSplashPlaybackDependencies(options) {
  let reduced = options.initialReducedMotion;
  /** @type {{ started?: () => void; motionChanged?: () => void }} */
  const callbacks = {};
  let closed = false;
  let nextTimer = 0;
  const timers = new Map();
  const drawn = [];
  const events = [];
  const canvas = {
    width: options.canvasWidth,
    height: options.canvasHeight,
    getContext: () => ({
      clearRect() {},
      drawImage: (frame) => drawn.push(frame.index)
    })
  };
  const substitutions = {
    "../icons/crop": {
      drawIconCrop: () => true
    },
    "./gif": {
      openGifBuffer: async () => ({
        metadata: options.metadata,
        decoder: {
          tracks: options.tracks,
          close: () => {
            closed = true;
          }
        }
      }),
      decodeTimedGifFrame: async (_source, index) => ({
        duration: options.frameDuration,
        bitmap: {
          index,
          close() {}
        }
      })
    },
    "../motion/system-preference": {
      readReducedMotion: () => reduced,
      subscribeReducedMotion: (callback) => {
        callbacks.motionChanged = callback;
        return () => {
          callbacks.motionChanged = undefined;
        };
      }
    }
  };
  const mockWindow = {
    setTimeout: (callback) => {
      timers.set(++nextTimer, callback);
      return nextTimer;
    },
    clearTimeout: (id) => timers.delete(id),
    addEventListener() {},
    removeEventListener() {}
  };
  const api = /** @type {import("../../../../src/config/ipc/schemas/contract.js").SplashApi} */ (/** @type {unknown} */ ({
    onStart: (callback) => {
      callbacks.started = callback;
      return () => {
        callbacks.started = undefined;
      };
    },
    playback: (result) => events.push(result)
  }));

  const document = {
    createElement: () => canvas
  };

  return {
    substitutions,
    window: mockWindow,
    document,
    api,
    callbacks,
    timers,
    drawn,
    events,
    decoderClosed: () => closed,
    setReducedMotion: (value) => {
      reduced = value;
    }
  };
}
