/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createAudioMock } from "../../../mocks/notification-audio.mock.mjs";

export const soundCases = {
  setup: {
    kinds: () => ["success", "error", "warning", "notification"],
    styles: () => ["classic", "minimal", "glass", "digital", "soft", "wood"],
    defaults: () => ({ enabled: false, success: /** @type {const} */ ("success-classic"), error: /** @type {const} */ ("error-classic"), warning: /** @type {const} */ ("warning-classic"), notification: /** @type {const} */ ("notification-soft"), volume: 50, successVolume: 100, errorVolume: 100, warningVolume: 100, notificationVolume: 100 })
  },

  soundCatalog: {
    expectedSize: /** @type {const} */ (24),
    expectedSoundOptions: "none",
    volumeGainCases: () => [
      [0, 0],
      [37, 0.37],
      [100, 1]
    ],
    allowSoundPlayback: true,
    enabled: true,
    kind: "none",
    masterIndividualExpectedCases: () => [
      [0, 100, 0],
      [100, 0, 0],
      [50, 50, 0.25],
      [75, 40, 0.3],
      [100, 100, 1]
    ],
    from: "524946462600000057415645666d7420100000000100010044ac0000885801000200100064617461020000000000",
    subarray: 0,
    truncatedWaveEnd: -1,
    writeUInt16LE: 2,
    channelCountOffset: 22,
    writeUInt32LE: 48000,
    sampleRateOffset: 24,
    unsupportedFloatFormatCode: 3,
    audioFormatOffset: 20
  },

  soundPersistence: {
    version: 1,
    revision: 3,
    success: "success-glass",
    legacyMasterVolumeVersion: 2,
    volume: 75,
    expectedVersion: /** @type {const} */ (3),
    enabled: true,
    error: "none",
    updatedMasterVolume: 37,
    successVolume: 20,
    expectedRevision: 3,
    isRequest: "soundChange",
    fieldCases: () => ["volume", "successVolume", "errorVolume", "warningVolume", "notificationVolume"],
    invalidCases: () => [-1, 101, 2.5, "50", null, NaN, Infinity],
    invalidSoundIdentifiers: () => ["error-classic", "../success-classic.wav", "unregistered"],
    expectedMap: () => ["log.notifications.sound.enabled", "log.notifications.sound.selected", "log.notifications.sound.volume.saved", "log.notifications.sound.volume.saved"],
    translate: "en",
    unknownLabelMessage: () => ({ id: "ui.unknown" }),
    translateJa: "ja",
    slice: 2,
    expectedVolumeLogParameters: () => [
      {
        setting: { id: "ui.notifications.sound.volume" },
        percent: 37
      },
      {
        setting: { id: "ui.notifications.sound.successVolume" },
        percent: 20
      }
    ],
    enabledDisabled: false,
    revisionAfterVolumeChange: 4,
    revisionAfterDisable: 5,
    expectedChange: () => []
  },

  soundPlayback: {
    expectedActiveAudioCount: 1,
    expectedPlaybackFailureCount: 1,
    audioGlobalKey: "Audio",
    configurable: true,
    writable: true,
    play: () => ({ id: "success-classic", gain: 0.5 }),
    playIdGain: () => ({ id: "error-glass", gain: 0.5 }),
    expectedSrc: () => /\/sounds\/success-classic\.wav$/,
    volume: 50,
    successVolume: 40,
    errorVolume: 60,
    expectedVolume: /** @type {const} */ (0.2),
    expectedErrorGain: /** @type {const} */ (0.3),
    reject: "decode failure",
    expectedId: /** @type {const} */ ("error-glass"),
    mutedWarningRequest: () => ({ id: "warning-wood", gain: 0 }),
    expectedLength: /** @type {const} */ (2),
    supersededNotificationRequest: () => ({ id: "notification-soft", gain: 1 }),
    replacementNotificationRequest: () => ({ id: "notification-digital", gain: 1 }),
    rejectSuperseded: "superseded",
    mutedMasterVolume: 0,
    mutedSuccessRequest: () => ({ id: "success-glass", gain: 0.5 }),
    queuedWarningRequest: () => ({ id: "warning-wood", gain: 0.5 }),
    mutedSuccessVolume: 0,
    warningVolume: 20,
    expectedAudioInstanceCountAfterQueue: /** @type {const} */ (6),
    expectedWarningSource: () => /\/sounds\/warning-wood\.wav$/,
    expectedWarningGain: /** @type {const} */ (0.1)
  },

  soundDispatch: {
    playSound: /** @type {const} */ ("success"),
    expectedRequests: () => [],
    expectedRevision: 0,
    enabled: true,
    volume: 40,
    successVolume: 25,
    warningVolume: 50,
    log: () => ({ id: /** @type {const} */ ("log.started") }),
    logId: () => ({ id: /** @type {const} */ ("log.notifications.sound.failed") }),
    warningSeverity: /** @type {const} */ ("warning"),
    expectedEnabledSoundRequests: () => [
      { id: "success-classic", gain: 0.1 }
    ],
    subscribeSound: "fixture delivery failure",
    playSoundWarning: /** @type {const} */ ("warning"),
    expectedValue: () => ({ id: "warning-classic", gain: 0.2 }),
    at: -1,
    expectedId: /** @type {const} */ ("log.notifications.sound.failed"),
    expectedLength: /** @type {const} */ (2),
    playSoundError: /** @type {const} */ ("error")
  }
};

/** @param {typeof soundCases.soundPlayback} samples */
export function installSoundPlaybackFixture(samples) {
  const { Audio, instances } = createAudioMock();
  const original = Object.getOwnPropertyDescriptor(globalThis, samples.audioGlobalKey);
  Object.defineProperty(globalThis, samples.audioGlobalKey, { configurable: samples.configurable, writable: samples.writable, value: Audio });

  function restore() {
    if (original) Object.defineProperty(globalThis, samples.audioGlobalKey, original);
    else Reflect.deleteProperty(globalThis, samples.audioGlobalKey);
  }

  return { instances, restore };
}
