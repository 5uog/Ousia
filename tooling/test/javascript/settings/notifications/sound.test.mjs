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

const { DEFAULT_SOUND, SOUND_PREFERENCES, soundOptions, soundPlayback, isSoundChange, SOUND_PLAYBACK_MODE } = load(join(root, "src/config/settings/notifications/sound.js"));
const { createSoundSettings } = load(join(root, "src/app/startup/settings/sound.js"));
const { createSoundPlayer } = load(join(root, "src/ui/client/notifications/sound.js"));
const { translate } = load(join(root, "src/config/shared/messages/catalog.js"));
const kinds = ["success", "error", "warning", "notification"];
const styles = ["classic", "minimal", "glass", "digital", "soft", "wood"];
/** @satisfies {import("../../../../../src/config/settings/notifications/sound.js").SoundPreferences} */
const defaults = { enabled: false, success: "success-classic", error: "error-classic", warning: "warning-classic", notification: "notification-soft", volume: 50 };

test(messages.logText("test.settings.sound.catalog"), () => {
  assert.deepEqual(DEFAULT_SOUND, defaults);
  assert.deepEqual(SOUND_ASSETS.filenames, kinds.flatMap((kind) => styles.map((style) => `${kind}-${style}.wav`)));
  assert.equal(new Set(SOUND_ASSETS.filenames).size, 24);

  for (const kind of kinds) {
    const ids = styles.map((style) => `${kind}-${style}`);
    assert.deepEqual(soundOptions(kind), ["none", ...ids]);
    for (const id of ids) {
      for (const [volume, gain] of [
        [0, 0],
        [37, 0.37],
        [100, 1]
      ]) {
        const value = { ...defaults, [kind]: id, volume };
        assert.equal(soundPlayback(value, kind), null);
        assert.deepEqual(soundPlayback(value, kind, true), { id, gain });
        assert.deepEqual(soundPlayback({ ...value, enabled: true }, kind), { id, gain });
      }
    }
    assert.equal(soundPlayback({ ...defaults, enabled: true, [kind]: "none" }, kind, true), null);
  }

  const pcm = Buffer.from("524946462600000057415645666d7420100000000100010044ac0000885801000200100064617461020000000000", "hex");
  assert.equal(validSound(pcm), true);
  assert.equal(validSound(pcm.subarray(0, -1)), false);
  const stereo = Buffer.from(pcm);
  stereo.writeUInt16LE(2, 22);
  assert.equal(validSound(stereo), false);
  const rate = Buffer.from(pcm);
  rate.writeUInt32LE(48000, 24);
  assert.equal(validSound(rate), false);
  const compressed = Buffer.from(pcm);
  compressed.writeUInt16LE(3, 20);
  assert.equal(validSound(compressed), false);
});

test(messages.logText("test.settings.sound.persistence"), () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const { volume, ...legacy } = defaults;
    settings.write(SOUND_PREFERENCES.key, {
      version: 1,
      revision: 3,
      value: { ...legacy, success: "success-glass" }
    });
    const service = createSoundSettings(settings);
    assert.deepEqual(service.snapshot().value, { ...defaults, success: "success-glass" });
    const value = { ...service.snapshot().value, enabled: true, error: "none", volume: 37 };
    const change = { expectedRevision: 3, value };
    assert.equal(isRequest("soundChange", { version: CONTRACT_VERSION, input: change }), true);
    for (const invalid of [-1, 101, 2.5, "50", null, NaN, Infinity]) assert.equal(isSoundChange({
      ...change,
      value: { ...value, volume: invalid }
    }), false);
    for (const invalid of ["error-classic", "../success-classic.wav", "unregistered"]) assert.equal(isSoundChange({
      ...change,
      value: { ...value, success: invalid }
    }), false);
    const logs = service.change(change);
    assert.deepEqual(logs.map((entry) => entry.id), ["log.notifications.sound.enabled", "log.notifications.sound.selected", "log.notifications.sound.volume.saved"]);
    for (const log of logs) {
      assert.notEqual(translate("en", log), translate("en", { id: "ui.unknown" }));
      assert.notEqual(translate("ja", log), translate("ja", { id: "ui.unknown" }));
    }
    assert.throws(() => service.change(change), errorId("error.settings.conflict"));
    const disabled = { ...value, enabled: false };
    service.change({ expectedRevision: 4, value: disabled });
    assert.deepEqual(createSoundSettings(settings).snapshot().value, disabled);
    assert.deepEqual(service.change({ expectedRevision: 5, value: disabled }), []);

    database.exec(READ_ONLY_FIXTURE_SQL);
    assert.throws(() => service.change({
      expectedRevision: 5,
      value: { ...disabled, volume }
    }), errorId("error.storage.settings"));
    assert.deepEqual(service.snapshot().value, disabled);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.sound.playback"), async () => {
  const instances = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, "Audio");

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

  Object.defineProperty(globalThis, "Audio", { configurable: true, writable: true, value: MockAudio });

  try {
    const failures = [];
    const player = createSoundPlayer((failure) => failures.push(failure), SOUND_PLAYBACK_MODE.event);
    player.play({ id: "success-classic", gain: 0.5 });
    player.play({ id: "error-glass", gain: 0.5 });
    assert.equal(instances.length, 1);
    assert.match(instances[0].src, /\/sounds\/success-classic\.wav$/);
    player.setGain(0.37);
    assert.equal(instances[0].volume, 0.37);
    instances[0].onended();
    assert.equal(instances[0].released, true);
    assert.equal(instances[1].volume, 0.37);
    instances[1].reject("decode failure");
    await Promise.resolve();
    assert.equal(failures.length, 1);
    assert.equal(failures[0].id, "error-glass");
    assert.equal(instances[1].released, true);
    player.play({ id: "warning-wood", gain: 0 });
    assert.equal(instances.length, 2);

    const preview = createSoundPlayer((failure) => failures.push(failure), SOUND_PLAYBACK_MODE.preview);
    preview.play({ id: "notification-soft", gain: 1 });
    preview.play({ id: "notification-digital", gain: 1 });
    assert.equal(instances[2].released, true);
    instances[2].reject("superseded");
    await Promise.resolve();
    assert.equal(failures.length, 1);
    preview.setGain(0);
    assert.equal(instances[3].released, true);
    preview.stop();
    player.stop();
  } finally {
    if (original) Object.defineProperty(globalThis, "Audio", original);
    else Reflect.deleteProperty(globalThis, "Audio");
  }
});

test(messages.logText("test.settings.sound.dispatch"), () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const service = createSoundSettings(createSettings(database));
    const application = createApplication(fixtureVersion, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, service);
    const requests = [];
    const unsubscribe = application.subscribeSound((request) => requests.push(request));
    application.playSound("success");
    assert.deepEqual(requests, []);

    application.changeSound({
      expectedRevision: 0,
      value: { ...defaults, enabled: true, volume: 37 }
    });
    application.log({ id: "log.started" });
    application.log({ id: "log.notifications.sound.failed" }, "warning");
    assert.deepEqual(requests, []);
    application.playSound("success");
    assert.deepEqual(requests, [
      { id: "success-classic", gain: 0.37 }
    ]);
    const removeFailingListener = application.subscribeSound(() => {
      throw "fixture delivery failure";
    });
    application.playSound("warning");
    assert.deepEqual(requests[1], { id: "warning-classic", gain: 0.37 });
    assert.equal(application.snapshot().logs.at(-1).message.id, "log.notifications.sound.failed");
    assert.equal(requests.length, 2);
    removeFailingListener();
    unsubscribe();
    application.playSound("error");
    assert.equal(requests.length, 2);
  } finally {
    database.close();
  }
});
