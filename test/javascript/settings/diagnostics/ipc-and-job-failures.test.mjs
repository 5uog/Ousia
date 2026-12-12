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
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { MANIFEST_PATH } from "../../../../tooling/repository/config/paths.mjs";
import { root, load, injected } from "../../fixtures/settings/runtime.fixture.mjs";
import { CONTRACT_VERSION, IPC } from "../../fixtures/settings/ipc.fixture.mjs";
import { DEFAULT_APPEARANCE, INITIAL_SETTING_REVISION, ICON_CROP, IMAGE_TRANSFER_CHUNK_BYTES, LANGUAGES } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE, openStorage } from "../../fixtures/settings/persistence.fixture.mjs";
import { ApplicationFailure, diagnosticOf, failureDiagnostic, translate, desktopLogSubject, fixtureException } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { assertNaturalLog, assertFixedLog } from "../../helpers/diagnostic-assertions.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { createDesktopSettings } from "../../fixtures/settings/desktop.fixture.mjs";
import { decodeBackgroundAsset, encodeBackgroundGif, themeDefinition, THEME_TRANSFER, isThemeTransfer, themeTransferImage, updateTheme, backgroundGifBytes, largeBackgroundGif } from "../../fixtures/settings/theme.fixture.mjs";
import { ipcAndJobFailuresCases as testData } from "../../fixtures/settings/diagnostics/ipc-and-job-failures.fixture.mjs";

test(messages.logText("test.settings.failure-details"), async () => {
  const samples = testData.settingsFailureDetails;
  for (const language of LANGUAGES) {
    const database = openDatabase(MEMORY_DATABASE);
    try {
      const preferences = createDesktopSettings(createSettings(database));
      const application = createApplication(fixtureVersion, { ...DEFAULT_APPEARANCE, language }, undefined, undefined, undefined, preferences);

      const login = /** @type {const} */ ({ key: samples.key, expectedRevision: INITIAL_SETTING_REVISION, value: samples.value });
      const reason = samples.reason();
      preferences.connect(login.key, () => false);
      const changed = await application.setDesktopSetting(login);
      const warning = changed.logs.at(samples.at);
      assert.equal(warning.message.id, samples.expectedId);
      assert.deepEqual(warning.message.params, { setting: desktopLogSubject(login.key) });
      assert.equal(warning.level, samples.expectedLevel);
      assert.equal(warning.diagnostic, translate(language, reason));
      assert.doesNotMatch(translate(language, warning.message), samples.expectedTranslate());

      const raw = fixtureException();

      assert.ok(raw instanceof Error);
      const diagnostic = diagnosticOf(raw);
      preferences.connect(login.key, () => {
        throw raw;
      });
      await preferences.applyStored(login.key);
      const repeated = application.desktopChanged().logs.at(samples.at);
      assert.equal(repeated.id, warning.id);
      assert.equal(repeated.count, warning.count + 1);
      assert.ok(repeated.diagnostic.endsWith(diagnostic));
      assert.equal(repeated.diagnosticParts.at(samples.at).level, samples.expectedLevel);
      assert.ok(repeated.diagnosticParts.at(samples.at).text.includes(translate(language, reason)));
      assert.ok(!translate(language, repeated.message).includes(diagnostic));

      application.setVisible(samples.setVisible);
      assert.equal(application.navigate(samples.navigate).unread, 0);
      assert.equal(application.navigate(samples.navigateSettings).unread, 0);
    } finally {
      database.close();
    }
  }
});

test(messages.logText("test.settings.ipc-details"), async () => {
  const samples = testData.settingsIpcDetails;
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
  const application = createApplication(fixtureVersion, { ...DEFAULT_APPEARANCE, showTaskbar: samples.showTaskbar }, undefined, undefined, undefined, preferences);
  const language = DEFAULT_APPEARANCE.language;
  /** @type {import("../../../../src/config/shared/messages/types.js").Message<"error.desktop.recovery">} */
  const readFailure = samples.readFailure();
  preferences.setGuard(() => {
    throw new ApplicationFailure(readFailure);
  });
  const raw = fixtureException();
  assert.ok(raw instanceof Error);
  const backgroundDirectory = mkdtempSync(join(tmpdir(), samples.backgroundStorageScope));
  const backgroundStorage = openStorage(backgroundDirectory);
  const storage = {
    /** @returns {string} */
    fileRoot: () => {
      throw raw;
    },
    appearance: backgroundStorage.appearance
  };
  const { dispose } = registerIpc(window, url, application, () => undefined, () => undefined, () => undefined, storage, jobs, samples.registerIpcUndefined(), () => null);
  try {
    const snapshot = application.snapshot;
    application.snapshot = () => ({ ...snapshot(), licenceRequired: samples.licenceRequired });

    for (const [operation, input] of samples.operationInputCases()) {
      const result = await invoke(operation, input);
      assert.equal(result.ok, false);
      assert.equal(result.error.id, samples.expectedId);
    }
    assert.equal((await invoke(samples.invoke, samples.noInput)).value.licenceRequired, true);
    assert.equal(confirmationRequests.length, 0);
    assert.deepEqual(removedJobs, samples.expectedRemovedJobs());
    application.snapshot = snapshot;

    const initialNavigation = application.snapshot();
    const ready = await invoke(samples.invokeReady, { page: initialNavigation.page, category: initialNavigation.settingsCategory });
    assert.equal(ready.ok, true);

    const reset = invoke(samples.invokeResetLocalData, samples.noInput);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(confirmationRequests.length, 1);
    const resetConfirmation = confirmationRequests[0];
    assert.equal(resetConfirmation.version, CONTRACT_VERSION);
    assert.equal(resetConfirmation.value.message, translate(language, samples.resetConfirmationMessage()));
    assert.equal(resetConfirmation.value.detail, translate(language, samples.resetDetailMessage()));
    assert.equal((await invoke(samples.invokeConfirmationResponse, { id: resetConfirmation.value.id, accepted: samples.accepted }, { ...trusted, senderFrame: samples.senderFrame })).ok, false);
    assert.equal((await invoke(samples.invokeConfirmationResponse, { id: resetConfirmation.value.id + 1, accepted: samples.acceptedEnabled })).value, false);
    assert.equal((await invoke(samples.invokeConfirmationResponse, { id: resetConfirmation.value.id, accepted: samples.accepted })).value, true);
    assert.equal((await reset).value, false);
    assert.equal(application.snapshot().logs.at(samples.at).message.id, samples.expectedIdLogDebugResetCancelled);
    assert.equal((await invoke(samples.invoke, samples.noInput)).ok, true);
    assert.equal((await invoke(samples.invokeConfirmationAction, samples.untrustedResetAction)).ok, false);

    const restart = invoke(samples.invokeRestart, samples.noInput);
    await new Promise((resolve) => setImmediate(resolve));
    const restartConfirmation = confirmationRequests.at(samples.at).value;
    assert.equal(restartConfirmation.message, translate(language, samples.restartConfirmationMessage()));
    assert.equal((await invoke(samples.invokeConfirmationResponse, { id: restartConfirmation.id, accepted: samples.accepted })).value, true);
    assert.equal((await restart).value, false);
    assert.equal(application.snapshot().logs.at(samples.at).message.id, samples.expectedIdLogAppRestartCancelled);

    const jobId = samples.jobId;
    const deletion = invoke(samples.invokeJobRemove, jobId);
    await new Promise((resolve) => setImmediate(resolve));
    const deletionConfirmation = confirmationRequests.at(samples.at).value;
    assert.equal(deletionConfirmation.message, translate(language, samples.jobRemovalConfirmationMessage()));
    assert.equal((await invoke(samples.invokeConfirmationResponse, { id: deletionConfirmation.id, accepted: samples.accepted })).value, true);
    assert.equal((await deletion).value, false);
    assert.deepEqual(removedJobs, samples.expectedRemovedJobs());
    assert.equal(application.snapshot().logs.at(samples.at).message.id, samples.expectedIdLogJobRemoveCancelled);
    const confirmedDeletion = invoke(samples.invokeJobRemove, jobId);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal((await invoke(samples.invokeConfirmationResponse, { id: confirmationRequests.at(samples.at).value.id, accepted: samples.acceptedEnabled })).value, true);
    assert.equal((await confirmedDeletion).value, true);
    assert.deepEqual(removedJobs, [jobId]);
    assert.equal(application.snapshot().logs.at(samples.at).message.id, samples.expectedIdLogJobRemoved);

    preferences.setGuard(() => undefined);
    preferences.connect(samples.connect, (value) => value);
    const style = await invoke(samples.invokeDesktopSetting, { key: samples.key, expectedRevision: preferences.snapshot().confirmationStyle.record.revision, value: samples.value });
    assert.equal(style.ok, true);
    const customCount = confirmationRequests.length;
    assert.equal((await invoke(samples.invokeResetLocalData, samples.noInput)).value, false);
    assert.equal(nativeConfirmations.length, 1);
    assert.equal(nativeConfirmations[0].message, resetConfirmation.value.message);
    assert.equal(confirmationRequests.length, customCount);
    assert.equal((await invoke(samples.invokeDesktopSetting, { key: samples.key, expectedRevision: preferences.snapshot().confirmationStyle.record.revision, value: samples.valueApplication })).ok, true);
    preferences.setGuard(() => {
      throw new ApplicationFailure(readFailure);
    });

    const denied = await invoke(samples.invoke, samples.noInput, { ...trusted, senderFrame: samples.senderFrame });
    assert.equal(denied.ok, false);
    assert.equal(application.snapshot().logs.at(samples.at).diagnostic, translate(language, denied.error));
    const invalid = await invoke(samples.invoke, samples.noInput, trusted, CONTRACT_VERSION + 1);
    assert.equal(invalid.ok, false);
    assert.equal(application.snapshot().logs.at(samples.at).diagnostic, translate(language, invalid.error));

    const refused = await invoke(samples.invokeDesktopSetting, { key: samples.keyTray, expectedRevision: INITIAL_SETTING_REVISION, value: samples.valueDisabled });
    assert.equal(refused.ok, false);
    const settingFailure = application.snapshot().logs.at(samples.at);
    assert.equal(settingFailure.message.id, samples.expectedIdLogDesktopChangeFailed);
    assert.deepEqual(settingFailure.message.params, { setting: desktopLogSubject(samples.desktopLogSubject) });
    assert.equal(settingFailure.diagnostic, translate(language, refused.error));
    assert.equal(settingFailure.level, samples.expectedLevel);

    const beforeAppearance = application.snapshot();
    const appearanceChange = {
      expectedRevision: beforeAppearance.appearanceRevision,
      value: { ...beforeAppearance.appearance, showTaskbar: samples.showTaskbarDisabled }
    };
    const firstRejection = await invoke(samples.invokeAppearance, appearanceChange);
    const firstLog = application.snapshot().logs.at(samples.at);
    const secondRejection = await invoke(samples.invokeAppearance, appearanceChange);
    const afterAppearance = application.snapshot();
    const aggregated = afterAppearance.logs.at(samples.at);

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
      backgroundMode: samples.backgroundMode,
      visuals: { backgroundBrightness: THEME_VISUALS.backgroundBrightness.minimum, backgroundBlur: THEME_VISUALS.backgroundBlur.maximum }
    };
    const invalidBackground = await invoke(samples.invokeThemeBackgroundSave, {
      ...command,
      visuals: { ...command.visuals, shadowStrength: THEME_VISUALS.shadowStrength.minimum }
    });
    assert.equal(invalidBackground.ok, false);
    assert.deepEqual(application.snapshot().appearance, afterAppearance.appearance);
    const updatedBackground = await invoke(samples.invokeThemeBackgroundSave, command);
    assert.equal(updatedBackground.ok, true);
    assert.equal(updatedBackground.value.appearanceRevision, afterAppearance.appearanceRevision + 1);
    assert.equal(updatedBackground.value.appearance.backgroundMode, command.backgroundMode);
    assert.deepEqual(updatedBackground.value.appearance.visuals, { ...afterAppearance.appearance.visuals, ...command.visuals });
    assert.equal(updatedBackground.value.appearance.backgroundImage, afterAppearance.appearance.backgroundImage);
    assert.ok(updatedBackground.value.logs.some(({ message }) => message.id === "log.appearance.background.mode.repeat.saved"));
    assert.ok(!updatedBackground.value.logs.some(({ message }) => message.id === "log.appearance.background.mode.repeat.applied"));
    const staleBackground = await invoke(samples.invokeThemeBackgroundSave, command);
    assert.equal(staleBackground.ok, false);
    assert.deepEqual(application.snapshot().appearance, updatedBackground.value.appearance);

    const asset = encodeBackgroundGif(largeBackgroundGif(), samples.selectedGifFrame, samples.stillGifPlayback);
    assert.ok(asset && asset.byteLength > ICON_CROP.maxSourceBytes);
    const uploadCommand = {
      ...command,
      expectedRevision: updatedBackground.value.appearanceRevision,
      data: { byteLength: asset.byteLength, transferId: samples.transferId }
    };
    const incomplete = await invoke(samples.invokeThemeBackgroundUpload, { action: samples.action, byteLength: asset.byteLength, transferId: samples.transferId, target: samples.target, revision: uploadCommand.expectedRevision });
    assert.equal(incomplete.ok, true);
    assert.equal((await invoke(samples.invokeThemeBackgroundSave, uploadCommand)).ok, false);
    assert.equal(application.snapshot().appearance.backgroundImage, null);
    assert.equal((await invoke(samples.invokeThemeBackgroundUpload, { action: samples.action, byteLength: asset.byteLength, transferId: samples.transferId, target: samples.target, revision: uploadCommand.expectedRevision })).ok, true);
    assert.equal((await invoke(samples.invokeThemeBackgroundUpload, { action: samples.actionAppend, transferId: samples.transferId, offset: IMAGE_TRANSFER_CHUNK_BYTES, data: asset.slice(samples.slice, IMAGE_TRANSFER_CHUNK_BYTES) })).ok, false);
    assert.equal((await invoke(samples.invokeThemeBackgroundUpload, samples.cancelActiveTransfer())).ok, true);
    assert.equal((await invoke(samples.invokeThemeBackgroundUpload, { action: samples.action, byteLength: asset.byteLength, transferId: samples.transferId, target: samples.target, revision: uploadCommand.expectedRevision })).ok, true);
    assert.equal((await invoke(samples.invokeThemeBackgroundUpload, samples.cancelUnknownTransfer())).ok, true);
    assert.equal((await invoke(samples.invokeThemeBackgroundUpload, { action: samples.actionAppend, transferId: samples.unknownTransferId, offset: samples.offset, data: asset.slice(samples.slice, IMAGE_TRANSFER_CHUNK_BYTES) })).ok, false);
    const beforeUpload = application.snapshot();
    for (let offset = 0; offset < asset.byteLength; offset += IMAGE_TRANSFER_CHUNK_BYTES) {
      assert.equal((await invoke(samples.invokeThemeBackgroundUpload, { action: samples.actionAppend, transferId: samples.transferId, offset, data: asset.slice(offset, offset + IMAGE_TRANSFER_CHUNK_BYTES) })).ok, true);
    }
    assert.deepEqual(application.snapshot(), beforeUpload);
    const savedBackground = await invoke(samples.invokeThemeBackgroundSave, uploadCommand);
    assert.equal(savedBackground.ok, true);
    const id = savedBackground.value.appearance.backgroundImage;
    assert.ok(id);
    backgroundStorage.appearance.save(savedBackground.value.appearance);
    const descriptor = await invoke(samples.invokeThemeBackgroundRead, samples.noInput);
    assert.deepEqual(descriptor.value, { id, byteLength: asset.byteLength });
    const received = new Uint8Array(asset.byteLength);
    for (let offset = 0; offset < asset.byteLength; offset += IMAGE_TRANSFER_CHUNK_BYTES) {
      const chunk = await invoke(samples.invokeThemeBackgroundChunk, { id, offset });
      assert.equal(chunk.ok, true);
      received.set(new Uint8Array(chunk.value), offset);
    }
    assert.deepEqual(received.buffer, asset);
    assert.equal((await invoke(samples.invokeThemeBackgroundChunk, { id, offset: samples.offset })).ok, false);
    assert.deepEqual(backgroundStorage.appearance.gifSelection(id), samples.expectedGifSelection());
    const portable = { version: THEME_TRANSFER.gifVersion, name: samples.name, definition: themeDefinition(DEFAULT_APPEARANCE), backgroundAsset: Buffer.from(asset).toString("base64") };
    assert.ok(isThemeTransfer(portable));
    assert.deepEqual(Uint8Array.from(Buffer.from(themeTransferImage(portable), "base64")).buffer, asset);

    const { encodeSplashImage, decodeSplashImage } = load(join(root, "src/config/settings/splash/splash-image.js"));
    const { INITIAL_CROP } = load(join(root, "src/config/settings/image/icon-crop.js"));
    const original = backgroundGifBytes();
    const still = encodeBackgroundGif(original, samples.selectedGifFrame, samples.stillGifPlayback);
    const splashAsset = encodeSplashImage(still, {
      name: samples.nameFixtureGif,
      crop: { ...INITIAL_CROP, zoom: samples.zoom, rotation: samples.rotation }
    });
    assert.ok(splashAsset);
    assert.deepEqual(Array.from(new Uint8Array(splashAsset).subarray(0, samples.splashAssetSignature().length)), samples.splashAssetSignature());
    assert.equal(decodeBackgroundAsset(splashAsset), null);
    assert.deepEqual(decodeSplashImage(splashAsset), {
      ...decodeBackgroundAsset(still),
      name: samples.nameFixtureGif,
      crop: { ...INITIAL_CROP, zoom: samples.zoom, rotation: samples.rotation }
    });
    assert.deepEqual(decodeSplashImage(still), { ...decodeBackgroundAsset(still), name: samples.nameNull, crop: samples.crop });
    assert.equal(decodeSplashImage(splashAsset.slice(samples.slice, samples.truncatedSplashHeaderEnd)), null);
    assert.equal(encodeSplashImage(still, {
      name: samples.nameFixtureGif,
      crop: { ...INITIAL_CROP, zoom: Infinity }
    }), null);

    async function uploadSplash(data, field) {
      const expectedRevision = application.snapshot().appearanceRevision;
      assert.equal((await invoke(samples.invokeSplashImageUpload, { action: samples.action, byteLength: data.byteLength, transferId: samples.splashTransferId, target: field, revision: expectedRevision })).ok, true);
      for (let offset = 0; offset < data.byteLength; offset += IMAGE_TRANSFER_CHUNK_BYTES) {
        assert.equal((await invoke(samples.invokeSplashImageUpload, { action: samples.actionAppend, transferId: samples.splashTransferId, offset, data: data.slice(offset, offset + IMAGE_TRANSFER_CHUNK_BYTES) })).ok, true);
      }
      return invoke(samples.invokeSplashImageSave, {
        field,
        expectedRevision,
        data: { byteLength: data.byteLength, transferId: samples.splashTransferId }
      });
    }

    const dedicated = await uploadSplash(splashAsset, samples.dedicatedSplashTarget);
    assert.equal(dedicated.ok, true);
    const dedicatedId = dedicated.value.appearance.splashImage;
    assert.ok(dedicatedId);
    backgroundStorage.appearance.save(dedicated.value.appearance);
    assert.deepEqual(backgroundStorage.appearance.read(dedicatedId), splashAsset);
    assertFixedLog(dedicated.value.logs.at(samples.precedingLogIndex).message, "log.splash.image.saved");
    assert.equal(dedicated.value.logs.at(samples.at).message.id, samples.expectedIdLogSplashGifFrameSaved);
    assert.deepEqual(dedicated.value.logs.at(samples.at).message.params, samples.expectedParams());
    assertNaturalLog(dedicated.value.logs.at(samples.at).message);
    assert.throws(() => backgroundStorage.appearance.save({ ...dedicated.value.appearance, backgroundImage: dedicatedId }));

    const beforeRejected = application.snapshot().appearance;
    assert.equal((await uploadSplash(splashAsset, samples.splashBackgroundTarget)).ok, false);
    assert.deepEqual(application.snapshot().appearance, beforeRejected);
    const splashBackground = await uploadSplash(still, samples.splashBackgroundTarget);
    assert.equal(splashBackground.ok, true);
    assert.equal(splashBackground.value.appearance.splashBackgroundMode, samples.expectedSplashBackgroundMode);
    assert.equal(splashBackground.value.appearance.splashImage, dedicatedId);
    backgroundStorage.appearance.save(splashBackground.value.appearance);
    const color = updateTheme(application, samples.selectSolidSplashBackground());
    const removed = await invoke(samples.invokeSplashImageSave, { field: samples.field, expectedRevision: color.appearanceRevision, data: samples.data });
    assert.equal(removed.ok, true);
    assert.equal(removed.value.appearance.splashBackgroundImage, null);
    assert.equal(removed.value.appearance.splashBackgroundMode, samples.expectedSplashBackgroundModeTransparent);
    assert.equal(removed.value.appearance.splashImage, dedicatedId);
    backgroundStorage.appearance.save(removed.value.appearance);
    assert.deepEqual(backgroundStorage.appearance.read(dedicatedId), splashAsset);

    const storageResult = await invoke(samples.invokeStorageRoot, samples.noInput);
    assert.equal(storageResult.ok, false);
    const storageFailure = application.snapshot().logs.at(samples.at);
    assert.equal(storageFailure.message.id, samples.expectedIdLogSettingsOperationFailed);
    assert.ok(storageFailure.diagnostic.startsWith(translate(language, storageResult.error)));
    assert.ok(storageFailure.diagnostic.endsWith(diagnosticOf(raw)));
    assert.ok(storageFailure.diagnosticParts.length);

    const iconError = samples.iconError;
    const iconResult = await invoke(samples.invokeReportClientFailure, iconError);
    assert.equal(iconResult.ok, true);
    const iconFailure = application.snapshot().logs.at(samples.at);
    assert.equal(iconFailure.message.id, samples.expectedIdLogAppIconFailed);
    assert.equal(iconFailure.diagnostic, translate(language, { id: iconError }));
    assert.equal(iconFailure.source, samples.expectedSource);
    const detail = diagnosticOf(raw);
    const rendererFailure = await invoke(samples.invokeReportClientFailure, { error: samples.error, detail });
    assert.equal(rendererFailure.ok, true);
    assert.equal(application.snapshot().logs.at(samples.at).message.id, samples.expectedIdLogRequestFailed);
    assert.equal(application.snapshot().logs.at(samples.at).diagnostic, detail);

    storage.fileRoot = () => backgroundDirectory;
    const previousRenderer = invoke(samples.invokeRelocateStorage, samples.noInput);
    await new Promise((resolve) => setImmediate(resolve));
    assert.ok(resolveFolder);
    listeners.get(samples.get)();
    const beforeReloadResponse = application.snapshot().logs;
    resolveFolder({
      canceled: samples.canceled,
      filePaths: [join(backgroundDirectory, samples.relocatedDirectory)]
    });
    assert.equal((await previousRenderer).value, backgroundDirectory);
    assert.deepEqual(application.snapshot().logs, beforeReloadResponse);

    const relocation = invoke(samples.invokeRelocateStorage, samples.noInput);
    await new Promise((resolve) => setImmediate(resolve));
    assert.ok(resolveFolder);
    dispose();
    const beforeLateFolder = application.snapshot().logs;
    resolveFolder({
      canceled: samples.canceled,
      filePaths: [join(backgroundDirectory, samples.relocatedDirectory)]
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
  const samples = testData.settingsJobDetails;
  const { createJobs } = load(join(root, "src/jobs/entry.js"));
  const { WORKER_VERSION } = load(join(root, "src/constants/worker.js"));
  const raw = fixtureException();
  assert.ok(raw instanceof Error);
  const job = {
    id: fixtureVersion,
    state: samples.state,
    manifest: { outputRoot: root, protocolVersion: WORKER_VERSION }
  };
  const storage = {
    fileRoot: () => root,
    jobs: {
      next: () => job.state === "queued" ? job : samples.next,
      get: () => job,
      begin: () => {
        job.state = samples.stateRunning;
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
    application.log(samples.log(), samples.errorSeverity, failureDiagnostic(DEFAULT_APPEARANCE.language, { id }, detail), samples.failureLogSource);
  }, (message) => application.log(message));

  jobs.start();
  await new Promise((resolve) => setImmediate(resolve));
  const failure = application.snapshot().logs.at(samples.at);
  assert.equal(job.state, samples.expectedState);
  assert.equal(failure.message.id, samples.expectedId);
  assert.equal(failure.level, samples.expectedLevel);
  assert.equal(failure.source, samples.expectedSource);
  assert.ok(failure.diagnostic.startsWith(translate(DEFAULT_APPEARANCE.language, samples.requestFailureMessage())));
  assert.ok(failure.diagnostic.endsWith(diagnosticOf(raw)));
  assert.ok(failure.diagnosticParts.length);
  await jobs.close();
});
