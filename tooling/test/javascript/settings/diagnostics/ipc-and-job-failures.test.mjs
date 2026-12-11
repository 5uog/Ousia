/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import messages from "../../../../messages/src/catalog.cjs";
import { MANIFEST_PATH } from "../../../../repository/config/paths.mjs";
import { root, load, injected } from "../../fixtures/settings/runtime.fixture.mjs";
import { CONTRACT_VERSION, IPC } from "../../fixtures/settings/ipc.fixture.mjs";
import { DEFAULT_APPEARANCE, INITIAL_SETTING_REVISION, ICON_CROP, IMAGE_TRANSFER_CHUNK_BYTES, LANGUAGES } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE, openStorage } from "../../fixtures/settings/persistence.fixture.mjs";
import { ApplicationFailure, diagnosticOf, failureDiagnostic, translate, assertNaturalLog, assertFixedLog, desktopLogSubject, fixtureException } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { createDesktopSettings } from "../../fixtures/settings/desktop.fixture.mjs";
import { decodeBackgroundAsset, encodeBackgroundGif, themeDefinition, THEME_TRANSFER, isThemeTransfer, themeTransferImage, updateTheme, backgroundGifBytes, largeBackgroundGif } from "../../fixtures/settings/theme.fixture.mjs";

test(messages.logText("test.settings.failure-details"), async () => {
  for (const language of LANGUAGES) {
    const database = openDatabase(MEMORY_DATABASE);
    try {
      const preferences = createDesktopSettings(createSettings(database));
      const application = createApplication(fixtureVersion, { ...DEFAULT_APPEARANCE, language }, undefined, undefined, undefined, preferences);

      const login = /** @type {const} */ ({ key: "login", expectedRevision: INITIAL_SETTING_REVISION, value: true });
      const reason = { id: "error.desktop.login" };
      preferences.connect(login.key, () => false);
      const changed = await application.setDesktopSetting(login);
      const warning = changed.logs.at(-1);
      assert.equal(warning.message.id, "log.desktop.failed");
      assert.deepEqual(warning.message.params, { setting: desktopLogSubject(login.key) });
      assert.equal(warning.level, "warning");
      assert.equal(warning.diagnostic, translate(language, reason));
      assert.doesNotMatch(translate(language, warning.message), /[.。].+/u);

      const raw = fixtureException();

      assert.ok(raw instanceof Error);
      const diagnostic = diagnosticOf(raw);
      preferences.connect(login.key, () => {
        throw raw;
      });
      await preferences.applyStored(login.key);
      const repeated = application.desktopChanged().logs.at(-1);
      assert.equal(repeated.id, warning.id);
      assert.equal(repeated.count, warning.count + 1);
      assert.ok(repeated.diagnostic.endsWith(diagnostic));
      assert.equal(repeated.diagnosticParts.at(-1).level, "warning");
      assert.ok(repeated.diagnosticParts.at(-1).text.includes(translate(language, reason)));
      assert.ok(!translate(language, repeated.message).includes(diagnostic));

      application.setVisible(true);
      assert.equal(application.navigate("logs").unread, 0);
      assert.equal(application.navigate("settings").unread, 0);
    } finally {
      database.close();
    }
  }
});

test(messages.logText("test.settings.ipc-details"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  const handlers = new Map();
  const confirmationRequests = [];
  const nativeConfirmations = [];
  const { CONFIRMATION_DIALOG } = load(join(root, "src/config/app/desktop/dialog.js"));
  /** @type {((result: { canceled: boolean, filePaths: string[] }) => void) | undefined} */
  let resolveFolder;
  const nativeDialog = {
    showOpenDialog: () => new Promise((resolve) => {
      resolveFolder = resolve;
    }),
    showMessageBox: async (_parent, options) => {
      nativeConfirmations.push(options);
      return { response: CONFIRMATION_DIALOG.cancel };
    }
  };
  const removedJobs = [];
  const jobs = {
    remove: (id) => {
      removedJobs.push(id);
      return true;
    }
  };
  const ipcMain = {
    handle: (channel, handler) => handlers.set(channel, handler),
    removeHandler: (channel) => handlers.delete(channel)
  };
  const { registerIpc } = injected("src/app/ipc/register.js", {
    electron: { ipcMain, dialog: nativeDialog },
    "./services/build-info": {
      createBuildInfo: () => ({
        read: () => undefined,
        copy: () => true
      })
    },
    "./services/dialogs/log-export": {
      exportLogs: () => true
    }
  });
  const url = pathToFileURL(join(root, MANIFEST_PATH)).href;
  const frame = { url };
  const listeners = new Map();
  const webContents = {
    on: (event, listener) => listeners.set(event, listener),
    removeListener: (event) => listeners.delete(event),
    mainFrame: frame,
    isDestroyed: () => false,
    isCrashed: () => false,
    getURL: () => url,
    send: (channel, event) => {
      if (channel === IPC.confirmationRequested) confirmationRequests.push(event);
    }
  };
  const window = {
    webContents,
    isDestroyed: () => false,
    isVisible: () => true,
    isMinimized: () => false
  };
  const trusted = { sender: webContents, senderFrame: frame };
  const invoke = (operation, input, event = trusted, version = CONTRACT_VERSION) => handlers.get(IPC[operation])(event, { version, input });
  const preferences = createDesktopSettings(createSettings(database));
  const application = createApplication(fixtureVersion, { ...DEFAULT_APPEARANCE, showTaskbar: true }, undefined, undefined, undefined, preferences);
  const language = DEFAULT_APPEARANCE.language;
  /** @type {import("../../../../../src/config/shared/messages/types.js").Message<"error.desktop.recovery">} */
  const readFailure = { id: "error.desktop.recovery" };
  preferences.setGuard(() => {
    throw new ApplicationFailure(readFailure);
  });
  const raw = fixtureException();
  assert.ok(raw instanceof Error);
  const backgroundDirectory = mkdtempSync(join(tmpdir(), "ousia-background-ipc-"));
  const backgroundStorage = openStorage(backgroundDirectory);
  const storage = {
    /** @returns {string} */
    fileRoot: () => {
      throw raw;
    },
    appearance: backgroundStorage.appearance
  };
  const { dispose } = registerIpc(window, url, application, () => undefined, () => undefined, () => undefined, storage, jobs, {}, () => null);
  try {
    const snapshot = application.snapshot;
    application.snapshot = () => ({ ...snapshot(), licenceRequired: true });

    for (const [operation, input] of [
      ["restart", null],
      ["resetLocalData", null],
      ["jobRemove", "00000000-0000-0000-0000-000000000001"]
    ]) {
      const result = await invoke(operation, input);
      assert.equal(result.ok, false);
      assert.equal(result.error.id, "error.licence.required");
    }
    assert.equal((await invoke("snapshot", null)).value.licenceRequired, true);
    assert.equal(confirmationRequests.length, 0);
    assert.deepEqual(removedJobs, []);
    application.snapshot = snapshot;

    const initialNavigation = application.snapshot();
    const ready = await invoke("ready", { page: initialNavigation.page, category: initialNavigation.settingsCategory });
    assert.equal(ready.ok, true);

    const reset = invoke("resetLocalData", null);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(confirmationRequests.length, 1);
    const resetConfirmation = confirmationRequests[0];
    assert.equal(resetConfirmation.version, CONTRACT_VERSION);
    assert.equal(resetConfirmation.value.message, translate(language, { id: "ui.debug.reset.confirm" }));
    assert.equal(resetConfirmation.value.detail, translate(language, { id: "ui.debug.reset.detail" }));
    assert.equal((await invoke("confirmationResponse", { id: resetConfirmation.value.id, accepted: false }, { ...trusted, senderFrame: null })).ok, false);
    assert.equal((await invoke("confirmationResponse", { id: resetConfirmation.value.id + 1, accepted: true })).value, false);
    assert.equal((await invoke("confirmationResponse", { id: resetConfirmation.value.id, accepted: false })).value, true);
    assert.equal((await reset).value, false);
    assert.equal(application.snapshot().logs.at(-1).message.id, "log.debug.reset.cancelled");
    assert.equal((await invoke("snapshot", null)).ok, true);
    assert.equal((await invoke("confirmationAction", "reset")).ok, false);

    const restart = invoke("restart", null);
    await new Promise((resolve) => setImmediate(resolve));
    const restartConfirmation = confirmationRequests.at(-1).value;
    assert.equal(restartConfirmation.message, translate(language, { id: "ui.restart.confirm" }));
    assert.equal((await invoke("confirmationResponse", { id: restartConfirmation.id, accepted: false })).value, true);
    assert.equal((await restart).value, false);
    assert.equal(application.snapshot().logs.at(-1).message.id, "log.app.restart.cancelled");

    const jobId = "00000000-0000-0000-0000-000000000001";
    const deletion = invoke("jobRemove", jobId);
    await new Promise((resolve) => setImmediate(resolve));
    const deletionConfirmation = confirmationRequests.at(-1).value;
    assert.equal(deletionConfirmation.message, translate(language, { id: "ui.jobs.remove_confirm" }));
    assert.equal((await invoke("confirmationResponse", { id: deletionConfirmation.id, accepted: false })).value, true);
    assert.equal((await deletion).value, false);
    assert.deepEqual(removedJobs, []);
    assert.equal(application.snapshot().logs.at(-1).message.id, "log.job.remove.cancelled");
    const confirmedDeletion = invoke("jobRemove", jobId);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal((await invoke("confirmationResponse", { id: confirmationRequests.at(-1).value.id, accepted: true })).value, true);
    assert.equal((await confirmedDeletion).value, true);
    assert.deepEqual(removedJobs, [jobId]);
    assert.equal(application.snapshot().logs.at(-1).message.id, "log.job.removed");

    preferences.setGuard(() => undefined);
    preferences.connect("confirmationStyle", (value) => value);
    const style = await invoke("desktopSetting", { key: "confirmationStyle", expectedRevision: preferences.snapshot().confirmationStyle.record.revision, value: "system" });
    assert.equal(style.ok, true);
    const customCount = confirmationRequests.length;
    assert.equal((await invoke("resetLocalData", null)).value, false);
    assert.equal(nativeConfirmations.length, 1);
    assert.equal(nativeConfirmations[0].message, resetConfirmation.value.message);
    assert.equal(confirmationRequests.length, customCount);
    assert.equal((await invoke("desktopSetting", { key: "confirmationStyle", expectedRevision: preferences.snapshot().confirmationStyle.record.revision, value: "application" })).ok, true);
    preferences.setGuard(() => {
      throw new ApplicationFailure(readFailure);
    });

    const denied = await invoke("snapshot", null, { ...trusted, senderFrame: null });
    assert.equal(denied.ok, false);
    assert.equal(application.snapshot().logs.at(-1).diagnostic, translate(language, denied.error));
    const invalid = await invoke("snapshot", null, trusted, CONTRACT_VERSION + 1);
    assert.equal(invalid.ok, false);
    assert.equal(application.snapshot().logs.at(-1).diagnostic, translate(language, invalid.error));

    const refused = await invoke("desktopSetting", { key: "tray", expectedRevision: INITIAL_SETTING_REVISION, value: false });
    assert.equal(refused.ok, false);
    const settingFailure = application.snapshot().logs.at(-1);
    assert.equal(settingFailure.message.id, "log.desktop.change.failed");
    assert.deepEqual(settingFailure.message.params, { setting: desktopLogSubject("tray") });
    assert.equal(settingFailure.diagnostic, translate(language, refused.error));
    assert.equal(settingFailure.level, "error");

    const beforeAppearance = application.snapshot();
    const appearanceChange = {
      expectedRevision: beforeAppearance.appearanceRevision,
      value: { ...beforeAppearance.appearance, showTaskbar: false }
    };
    const firstRejection = await invoke("appearance", appearanceChange);
    const firstLog = application.snapshot().logs.at(-1);
    const secondRejection = await invoke("appearance", appearanceChange);
    const afterAppearance = application.snapshot();
    const aggregated = afterAppearance.logs.at(-1);

    assert.equal(firstRejection.ok, false);
    assert.equal(firstRejection.error.id, readFailure.id);
    assert.deepEqual(secondRejection, firstRejection);
    assert.equal(aggregated.id, firstLog.id);
    assert.equal(aggregated.count, firstLog.count + 1);
    assert.equal(aggregated.diagnostic, translate(language, readFailure));
    assert.deepEqual(aggregated.diagnosticParts, firstLog.diagnosticParts);
    assert.equal(afterAppearance.logs.length, beforeAppearance.logs.length + 1);
    assert.equal(afterAppearance.unread, beforeAppearance.unread + 1);
    assert.equal(afterAppearance.appearance.showTaskbar, true);

    const { KEEP_THEME_BACKGROUND } = load(join(root, "src/config/settings/theme/theme-background.js"));
    const { THEME_VISUALS } = load(join(root, "src/config/settings/theme/theme-visuals.js"));
    const command = {
      expectedRevision: afterAppearance.appearanceRevision,
      data: KEEP_THEME_BACKGROUND,
      backgroundMode: "repeat",
      visuals: { backgroundBrightness: THEME_VISUALS.backgroundBrightness.minimum, backgroundBlur: THEME_VISUALS.backgroundBlur.maximum }
    };
    const invalidBackground = await invoke("themeBackgroundSave", {
      ...command,
      visuals: { ...command.visuals, shadowStrength: THEME_VISUALS.shadowStrength.minimum }
    });
    assert.equal(invalidBackground.ok, false);
    assert.deepEqual(application.snapshot().appearance, afterAppearance.appearance);
    const updatedBackground = await invoke("themeBackgroundSave", command);
    assert.equal(updatedBackground.ok, true);
    assert.equal(updatedBackground.value.appearanceRevision, afterAppearance.appearanceRevision + 1);
    assert.equal(updatedBackground.value.appearance.backgroundMode, command.backgroundMode);
    assert.deepEqual(updatedBackground.value.appearance.visuals, { ...afterAppearance.appearance.visuals, ...command.visuals });
    assert.equal(updatedBackground.value.appearance.backgroundImage, afterAppearance.appearance.backgroundImage);
    assert.ok(updatedBackground.value.logs.some(({ message }) => message.id === "log.appearance.background.mode.repeat.saved"));
    assert.ok(!updatedBackground.value.logs.some(({ message }) => message.id === "log.appearance.background.mode.repeat.applied"));
    const staleBackground = await invoke("themeBackgroundSave", command);
    assert.equal(staleBackground.ok, false);
    assert.deepEqual(application.snapshot().appearance, updatedBackground.value.appearance);

    const asset = encodeBackgroundGif(largeBackgroundGif(), 1, false);
    assert.ok(asset && asset.byteLength > ICON_CROP.maxSourceBytes);
    const uploadCommand = {
      ...command,
      expectedRevision: updatedBackground.value.appearanceRevision,
      data: { byteLength: asset.byteLength, transferId: 1 }
    };
    const incomplete = await invoke("themeBackgroundUpload", { action: "begin", byteLength: asset.byteLength, transferId: 1, target: "themeBackground", revision: uploadCommand.expectedRevision });
    assert.equal(incomplete.ok, true);
    assert.equal((await invoke("themeBackgroundSave", uploadCommand)).ok, false);
    assert.equal(application.snapshot().appearance.backgroundImage, null);
    assert.equal((await invoke("themeBackgroundUpload", { action: "begin", byteLength: asset.byteLength, transferId: 1, target: "themeBackground", revision: uploadCommand.expectedRevision })).ok, true);
    assert.equal((await invoke("themeBackgroundUpload", { action: "append", transferId: 1, offset: IMAGE_TRANSFER_CHUNK_BYTES, data: asset.slice(0, IMAGE_TRANSFER_CHUNK_BYTES) })).ok, false);
    assert.equal((await invoke("themeBackgroundUpload", { action: "cancel", transferId: 1 })).ok, true);
    assert.equal((await invoke("themeBackgroundUpload", { action: "begin", byteLength: asset.byteLength, transferId: 1, target: "themeBackground", revision: uploadCommand.expectedRevision })).ok, true);
    assert.equal((await invoke("themeBackgroundUpload", { action: "cancel", transferId: 0 })).ok, true);
    assert.equal((await invoke("themeBackgroundUpload", { action: "append", transferId: 0, offset: 0, data: asset.slice(0, IMAGE_TRANSFER_CHUNK_BYTES) })).ok, false);
    const beforeUpload = application.snapshot();
    for (let offset = 0; offset < asset.byteLength; offset += IMAGE_TRANSFER_CHUNK_BYTES) {
      assert.equal((await invoke("themeBackgroundUpload", { action: "append", transferId: 1, offset, data: asset.slice(offset, offset + IMAGE_TRANSFER_CHUNK_BYTES) })).ok, true);
    }
    assert.deepEqual(application.snapshot(), beforeUpload);
    const savedBackground = await invoke("themeBackgroundSave", uploadCommand);
    assert.equal(savedBackground.ok, true);
    const id = savedBackground.value.appearance.backgroundImage;
    assert.ok(id);
    backgroundStorage.appearance.save(savedBackground.value.appearance);
    const descriptor = await invoke("themeBackgroundRead", null);
    assert.deepEqual(descriptor.value, { id, byteLength: asset.byteLength });
    const received = new Uint8Array(asset.byteLength);
    for (let offset = 0; offset < asset.byteLength; offset += IMAGE_TRANSFER_CHUNK_BYTES) {
      const chunk = await invoke("themeBackgroundChunk", { id, offset });
      assert.equal(chunk.ok, true);
      received.set(new Uint8Array(chunk.value), offset);
    }
    assert.deepEqual(received.buffer, asset);
    assert.equal((await invoke("themeBackgroundChunk", { id, offset: 0 })).ok, false);
    assert.deepEqual(backgroundStorage.appearance.gifSelection(id), { frame: 1, animated: false });
    const portable = { version: THEME_TRANSFER.gifVersion, name: "GIF", definition: themeDefinition(DEFAULT_APPEARANCE), backgroundAsset: Buffer.from(asset).toString("base64") };
    assert.ok(isThemeTransfer(portable));
    assert.deepEqual(Uint8Array.from(Buffer.from(themeTransferImage(portable), "base64")).buffer, asset);

    const { encodeSplashImage, decodeSplashImage } = load(join(root, "src/config/settings/splash/splash-image.js"));
    const { INITIAL_CROP } = load(join(root, "src/config/settings/image/icon-crop.js"));
    const original = backgroundGifBytes();
    const still = encodeBackgroundGif(original, 1, false);
    const splashAsset = encodeSplashImage(still, {
      name: "fixture.gif",
      crop: { ...INITIAL_CROP, zoom: 2, rotation: 30 }
    });
    assert.ok(splashAsset);
    assert.equal(decodeBackgroundAsset(splashAsset), null);
    assert.deepEqual(decodeSplashImage(splashAsset), {
      ...decodeBackgroundAsset(still),
      name: "fixture.gif",
      crop: { ...INITIAL_CROP, zoom: 2, rotation: 30 }
    });
    assert.deepEqual(decodeSplashImage(still), { ...decodeBackgroundAsset(still), name: null, crop: null });
    assert.equal(decodeSplashImage(splashAsset.slice(0, 12)), null);
    assert.equal(encodeSplashImage(still, {
      name: "fixture.gif",
      crop: { ...INITIAL_CROP, zoom: Infinity }
    }), null);

    async function uploadSplash(data, field) {
      const expectedRevision = application.snapshot().appearanceRevision;
      assert.equal((await invoke("splashImageUpload", { action: "begin", byteLength: data.byteLength, transferId: 2, target: field, revision: expectedRevision })).ok, true);
      for (let offset = 0; offset < data.byteLength; offset += IMAGE_TRANSFER_CHUNK_BYTES) {
        assert.equal((await invoke("splashImageUpload", { action: "append", transferId: 2, offset, data: data.slice(offset, offset + IMAGE_TRANSFER_CHUNK_BYTES) })).ok, true);
      }
      return invoke("splashImageSave", {
        field,
        expectedRevision,
        data: { byteLength: data.byteLength, transferId: 2 }
      });
    }

    const dedicated = await uploadSplash(splashAsset, "splashImage");
    assert.equal(dedicated.ok, true);
    const dedicatedId = dedicated.value.appearance.splashImage;
    assert.ok(dedicatedId);
    backgroundStorage.appearance.save(dedicated.value.appearance);
    assert.deepEqual(backgroundStorage.appearance.read(dedicatedId), splashAsset);
    assertFixedLog(dedicated.value.logs.at(-2).message, "log.splash.image.saved");
    assert.equal(dedicated.value.logs.at(-1).message.id, "log.splash.gif.frame.saved");
    assert.deepEqual(dedicated.value.logs.at(-1).message.params, { frame: 2 });
    assertNaturalLog(dedicated.value.logs.at(-1).message);
    assert.throws(() => backgroundStorage.appearance.save({ ...dedicated.value.appearance, backgroundImage: dedicatedId }));

    const beforeRejected = application.snapshot().appearance;
    assert.equal((await uploadSplash(splashAsset, "splashBackgroundImage")).ok, false);
    assert.deepEqual(application.snapshot().appearance, beforeRejected);
    const splashBackground = await uploadSplash(still, "splashBackgroundImage");
    assert.equal(splashBackground.ok, true);
    assert.equal(splashBackground.value.appearance.splashBackgroundMode, "image");
    assert.equal(splashBackground.value.appearance.splashImage, dedicatedId);
    backgroundStorage.appearance.save(splashBackground.value.appearance);
    const color = updateTheme(application, { splashBackgroundMode: "color" });
    const removed = await invoke("splashImageSave", { field: "splashBackgroundImage", expectedRevision: color.appearanceRevision, data: null });
    assert.equal(removed.ok, true);
    assert.equal(removed.value.appearance.splashBackgroundImage, null);
    assert.equal(removed.value.appearance.splashBackgroundMode, "transparent");
    assert.equal(removed.value.appearance.splashImage, dedicatedId);
    backgroundStorage.appearance.save(removed.value.appearance);
    assert.deepEqual(backgroundStorage.appearance.read(dedicatedId), splashAsset);

    const storageResult = await invoke("storageRoot", null);
    assert.equal(storageResult.ok, false);
    const storageFailure = application.snapshot().logs.at(-1);
    assert.equal(storageFailure.message.id, "log.settings.operation.failed");
    assert.ok(storageFailure.diagnostic.startsWith(translate(language, storageResult.error)));
    assert.ok(storageFailure.diagnostic.endsWith(diagnosticOf(raw)));
    assert.ok(storageFailure.diagnosticParts.length);

    const iconError = "error.app.icon.decode_failed";
    const iconResult = await invoke("reportClientFailure", iconError);
    assert.equal(iconResult.ok, true);
    const iconFailure = application.snapshot().logs.at(-1);
    assert.equal(iconFailure.message.id, "log.app.icon.failed");
    assert.equal(iconFailure.diagnostic, translate(language, { id: iconError }));
    assert.equal(iconFailure.source, "renderer");
    const detail = diagnosticOf(raw);
    const rendererFailure = await invoke("reportClientFailure", { error: null, detail });
    assert.equal(rendererFailure.ok, true);
    assert.equal(application.snapshot().logs.at(-1).message.id, "log.request.failed");
    assert.equal(application.snapshot().logs.at(-1).diagnostic, detail);

    storage.fileRoot = () => backgroundDirectory;
    const previousRenderer = invoke("relocateStorage", null);
    await new Promise((resolve) => setImmediate(resolve));
    assert.ok(resolveFolder);
    listeners.get("did-navigate")();
    const beforeReloadResponse = application.snapshot().logs;
    resolveFolder({
      canceled: false,
      filePaths: [join(backgroundDirectory, "other")]
    });
    assert.equal((await previousRenderer).value, backgroundDirectory);
    assert.deepEqual(application.snapshot().logs, beforeReloadResponse);

    const relocation = invoke("relocateStorage", null);
    await new Promise((resolve) => setImmediate(resolve));
    assert.ok(resolveFolder);
    dispose();
    const beforeLateFolder = application.snapshot().logs;
    resolveFolder({
      canceled: false,
      filePaths: [join(backgroundDirectory, "other")]
    });
    assert.equal((await relocation).value, backgroundDirectory);
    assert.deepEqual(application.snapshot().logs, beforeLateFolder);
  } finally {
    dispose();
    backgroundStorage.close();
    rmSync(backgroundDirectory, { recursive: true, force: true });
    database.close();
  }
});

test(messages.logText("test.settings.job-details"), async () => {
  const { createJobs } = load(join(root, "src/jobs/entry.js"));
  const { WORKER } = load(join(root, "src/config/runtime/contract.js"));
  const raw = fixtureException();
  assert.ok(raw instanceof Error);
  const job = {
    id: fixtureVersion,
    state: "queued",
    manifest: { outputRoot: root, protocolVersion: WORKER.protocolVersion }
  };
  const storage = {
    fileRoot: () => root,
    jobs: {
      next: () => job.state === "queued" ? job : null,
      get: () => job,
      begin: () => {
        job.state = "running";
      },
      transition: (_id, previous, next) => {
        assert.equal(job.state, previous);
        job.state = next;
      }
    }
  };
  const runtime = {
    execute: () => {
      throw raw;
    },
    close: async () => undefined
  };
  const application = createApplication(fixtureVersion);
  const jobs = createJobs(storage, runtime, () => undefined, (id, detail) => {
    application.log({ id: "log.job.failed" }, "error", failureDiagnostic(DEFAULT_APPEARANCE.language, { id }, detail), "native");
  }, (message) => application.log(message));

  jobs.start();
  await new Promise((resolve) => setImmediate(resolve));
  const failure = application.snapshot().logs.at(-1);
  assert.equal(job.state, "failed");
  assert.equal(failure.message.id, "log.job.failed");
  assert.equal(failure.level, "error");
  assert.equal(failure.source, "native");
  assert.ok(failure.diagnostic.startsWith(translate(DEFAULT_APPEARANCE.language, { id: "error.request.failed" })));
  assert.ok(failure.diagnostic.endsWith(diagnosticOf(raw)));
  assert.ok(failure.diagnosticParts.length);
  await jobs.close();
});
