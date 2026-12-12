/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE, READ_ONLY_FIXTURE_SQL } from "../../fixtures/settings/persistence.fixture.mjs";
import { errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { CONTRACT_VERSION, isRequest } from "../../fixtures/settings/ipc.fixture.mjs";
import { SOUND_ASSETS } from "../../../../build/config/sounds.mjs";
import { validSound } from "../../../../build/src/desktop/sounds.mjs";
import { soundCases as testData } from "../../fixtures/settings/notifications/sound.fixture.mjs";

const { DEFAULT_SOUND, SOUND_PREFERENCES, soundOptions, soundPlayback, isSoundChange, SOUND_PLAYBACK_MODE } = load(join(root, "src/config/settings/notifications/sound.js"));
const { createSoundSettings } = load(join(root, "src/app/startup/settings/sound.js"));
const { createSoundPlayer } = load(join(root, "src/ui/client/notifications/sound.js"));
const { translate } = load(join(root, "src/config/shared/messages/catalog.js"));
const kinds = testData.setup.kinds();
const styles = testData.setup.styles();
/** @satisfies {import("../../../../../src/config/settings/notifications/sound.js").SoundPreferences} */
const defaults = testData.setup.defaults();

test(messages.logText("test.settings.sound.catalog"), () => {
  const samples = testData.soundCatalog;
  assert.deepEqual(DEFAULT_SOUND, defaults);
  assert.deepEqual(SOUND_ASSETS.filenames, kinds.flatMap((kind) => styles.map((style) => `${kind}-${style}.wav`)));
  assert.equal(new Set(SOUND_ASSETS.filenames).size, samples.expectedSize);

  for (const kind of kinds) {
    const ids = styles.map((style) => `${kind}-${style}`);
    assert.deepEqual(soundOptions(kind), [samples.expectedSoundOptions, ...ids]);
    for (const id of ids) {
      for (const [volume, gain] of samples.volumeGainCases()) {
        const value = { ...defaults, [kind]: id, volume };
        assert.equal(soundPlayback(value, kind), null);
        assert.deepEqual(soundPlayback(value, kind, samples.allowSoundPlayback), { id, gain });
        assert.deepEqual(soundPlayback({ ...value, enabled: samples.enabled }, kind), { id, gain });
      }
    }
    assert.equal(soundPlayback({ ...defaults, enabled: samples.enabled, [kind]: samples.kind }, kind, samples.allowSoundPlayback), null);
    const id = `${kind}-classic`;
    for (const [master, individual, expected] of samples.masterIndividualExpectedCases()) {
      const value = { ...defaults, enabled: samples.enabled, [kind]: id, volume: master, [`${kind}Volume`]: individual };
      assert.deepEqual(soundPlayback(value, kind), { id, gain: expected });
      assert.deepEqual(soundPlayback(value, kind, samples.allowSoundPlayback), { id, gain: expected });
    }
  }

  const pcm = Buffer.from(samples.from, "hex");
  assert.equal(validSound(pcm), true);
  assert.equal(validSound(pcm.subarray(samples.subarray, samples.truncatedWaveEnd)), false);
  const stereo = Buffer.from(pcm);
  stereo.writeUInt16LE(samples.writeUInt16LE, samples.channelCountOffset);
  assert.equal(validSound(stereo), false);
  const rate = Buffer.from(pcm);
  rate.writeUInt32LE(samples.writeUInt32LE, samples.sampleRateOffset);
  assert.equal(validSound(rate), false);
  const compressed = Buffer.from(pcm);
  compressed.writeUInt16LE(samples.unsupportedFloatFormatCode, samples.audioFormatOffset);
  assert.equal(validSound(compressed), false);
});

test(messages.logText("test.settings.sound.persistence"), () => {
  const samples = testData.soundPersistence;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const { volume, successVolume, errorVolume, warningVolume, notificationVolume, ...legacy } = defaults;
    settings.write(SOUND_PREFERENCES.key, {
      version: samples.version,
      revision: samples.revision,
      value: { ...legacy, success: samples.success }
    });
    assert.deepEqual(createSoundSettings(settings).snapshot().value, { ...defaults, success: samples.success });
    settings.write(SOUND_PREFERENCES.key, {
      version: samples.legacyMasterVolumeVersion,
      revision: samples.revision,
      value: { ...legacy, success: samples.success, volume: samples.volume }
    });
    const service = createSoundSettings(settings);
    assert.deepEqual(service.snapshot().value, { ...defaults, success: samples.success, volume: samples.volume });
    assert.equal(service.snapshot().version, samples.expectedVersion);
    const value = { ...service.snapshot().value, enabled: samples.enabled, error: samples.error, volume: samples.updatedMasterVolume, successVolume: samples.successVolume };
    const change = { expectedRevision: samples.expectedRevision, value };
    assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: change }), true);
    for (const field of samples.fieldCases()) {
      for (const invalid of samples.invalidCases()) assert.equal(isSoundChange({
        ...change,
        value: { ...value, [field]: invalid }
      }), false);
      const { [field]: omitted, ...incomplete } = value;
      assert.equal(isSoundChange({ ...change, value: incomplete }), false);
    }
    for (const invalid of samples.invalidSoundIdentifiers()) assert.equal(isSoundChange({
      ...change,
      value: { ...value, success: invalid }
    }), false);
    const logs = service.change(change);
    assert.deepEqual(logs.map((entry) => entry.id), samples.expectedMap());
    for (const log of logs) {
      assert.notEqual(translate(samples.translate, log), translate(samples.translate, samples.unknownLabelMessage()));
      assert.notEqual(translate(samples.translateJa, log), translate(samples.translateJa, samples.unknownLabelMessage()));
    }
    assert.deepEqual(logs.slice(samples.slice).map((log) => log.params), samples.expectedVolumeLogParameters());
    assert.throws(() => service.change(change), errorId("error.settings.conflict"));
    const disabled = { ...value, enabled: samples.enabledDisabled };
    service.change({ expectedRevision: samples.revisionAfterVolumeChange, value: disabled });
    assert.deepEqual(createSoundSettings(settings).snapshot().value, disabled);
    assert.deepEqual(service.change({ expectedRevision: samples.revisionAfterDisable, value: disabled }), samples.expectedChange());

    database.exec(READ_ONLY_FIXTURE_SQL);
    assert.throws(() => service.change({
      expectedRevision: samples.revisionAfterDisable,
      value: { ...disabled, volume }
    }), errorId("error.storage.settings"));
    assert.deepEqual(service.snapshot().value, disabled);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.sound.playback"), async () => {
  const samples = testData.soundPlayback;
  const instances = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, samples.audioGlobalKey);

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

  Object.defineProperty(globalThis, samples.audioGlobalKeyForOverride, { configurable: samples.configurable, writable: samples.writable, value: MockAudio });

  try {
    const failures = [];
    const player = createSoundPlayer((failure) => failures.push(failure), SOUND_PLAYBACK_MODE.event);
    player.play(samples.play());
    player.play(samples.playIdGain());
    assert.equal(instances.length, 1);
    assert.match(instances[0].src, samples.expectedSrc());
    player.setPreferences({ ...defaults, volume: samples.volume, successVolume: samples.successVolume, errorVolume: samples.errorVolume });
    assert.equal(instances[0].volume, samples.expectedVolume);
    instances[0].onended();
    assert.equal(instances[0].released, true);
    assert.equal(instances[1].volume, samples.expectedErrorGain);
    instances[1].reject(samples.reject);
    await Promise.resolve();
    assert.equal(failures.length, 1);
    assert.equal(failures[0].id, samples.expectedId);
    assert.equal(instances[1].released, true);
    player.play(samples.mutedWarningRequest());
    assert.equal(instances.length, samples.expectedLength);

    const preview = createSoundPlayer((failure) => failures.push(failure), SOUND_PLAYBACK_MODE.preview);
    preview.play(samples.supersededNotificationRequest());
    preview.play(samples.replacementNotificationRequest());
    assert.equal(instances[2].released, true);
    instances[2].reject(samples.rejectSuperseded);
    await Promise.resolve();
    assert.equal(failures.length, 1);
    preview.setPreferences({ ...defaults, volume: samples.mutedMasterVolume });
    assert.equal(instances[3].released, true);
    preview.stop();
    player.play(samples.play());
    player.play(samples.mutedSuccessRequest());
    player.play(samples.queuedWarningRequest());
    player.setPreferences({ ...defaults, successVolume: samples.mutedSuccessVolume, warningVolume: samples.warningVolume });
    assert.equal(instances[4].released, true);
    assert.equal(instances.length, samples.expectedAudioInstanceCountAfterQueue);
    assert.match(instances[5].src, samples.expectedWarningSource());
    assert.equal(instances[5].volume, samples.expectedWarningGain);
    player.play(samples.playIdGain());
    player.setPreferences({ ...defaults, volume: samples.mutedMasterVolume });
    assert.equal(instances[5].released, true);
    player.setPreferences(defaults);
    assert.equal(instances.length, samples.expectedAudioInstanceCountAfterQueue);
    player.stop();
  } finally {
    if (original) Object.defineProperty(globalThis, samples.audioGlobalKeyForOverride, original);
    else Reflect.deleteProperty(globalThis, samples.audioGlobalKeyForCleanup);
  }
});

test(messages.logText("test.settings.sound.dispatch"), () => {
  const samples = testData.soundDispatch;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const service = createSoundSettings(createSettings(database));
    const application = createApplication(fixtureVersion, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, service);
    const requests = [];
    const unsubscribe = application.subscribeSound((request) => requests.push(request));
    application.playSound(samples.playSound);
    assert.deepEqual(requests, samples.expectedRequests());

    application.changeSound({
      expectedRevision: samples.expectedRevision,
      value: { ...defaults, enabled: samples.enabled, volume: samples.volume, successVolume: samples.successVolume, warningVolume: samples.warningVolume }
    });
    application.log(samples.log());
    application.log(samples.logId(), samples.warningSeverity);
    assert.deepEqual(requests, samples.expectedRequests());
    application.playSound(samples.playSound);
    assert.deepEqual(requests, samples.expectedEnabledSoundRequests());
    const removeFailingListener = application.subscribeSound(() => {
      throw samples.subscribeSound;
    });
    application.playSound(samples.playSoundWarning);
    assert.deepEqual(requests[1], samples.expectedValue());
    assert.equal(application.snapshot().logs.at(samples.at).message.id, samples.expectedId);
    assert.equal(requests.length, samples.expectedLength);
    removeFailingListener();
    unsubscribe();
    application.playSound(samples.playSoundError);
    assert.equal(requests.length, samples.expectedLength);
  } finally {
    database.close();
  }
});
