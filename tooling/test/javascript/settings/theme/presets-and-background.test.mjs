/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { compileFunction } from "node:vm";
import messages from "../../../../messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { themeContrast, activeThemeColors, BACKGROUND_MODES, decodeBackgroundAsset, encodeBackgroundGif, themeImageDimensions, themeDefinition, isThemePresetLibrary, THEME_TRANSFER, isThemeTransfer, themeTransferImage, observeTheme, updateTheme, singleFrameGifFixture, backgroundGifBytes } from "../../fixtures/settings/theme.fixture.mjs";
import { DEFAULT_APPEARANCE, restoreAppearance, GIF_MIME } from "../../fixtures/settings/appearance.fixture.mjs";
import { ApplicationFailure, errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { assertNaturalLog, assertFixedLog } from "../../helpers/diagnostic-assertions.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { openStorage } from "../../fixtures/settings/persistence.fixture.mjs";
import { presetsAndBackgroundCases as testData } from "../../fixtures/settings/theme/presets-and-background.fixture.mjs";

test(messages.logText("test.settings.theme-preset-lifecycle"), () => {
  const samples = testData.settingsThemePresetLifecycle;
  const application = createApplication(fixtureVersion);
  const command = (action) => application.changeThemePreset({ expectedRevision: application.snapshot().appearanceRevision, ...action });
  const name = samples.name;
  const first = command({ action: samples.action, name }).appearance.themePresets.entries[0];
  const duplicate = command({ action: samples.actionDuplicate, id: first.id, name }).appearance.themePresets.entries[1];
  assert.notEqual(first.id, duplicate.id);
  command({ action: samples.actionRename, id: duplicate.id, name: samples.nameSampleCopy });
  const selected = command({ action: samples.actionApply, id: first.id });
  assert.equal(selected.appearance.themePresets.selected, first.id);
  const confirmed = application.confirmAppearance(observeTheme(selected));
  assertFixedLog(confirmed.logs.find(({ message }) => message.id === "log.theme.preset.applied").message, "log.theme.preset.applied");
  const removed = command({ action: samples.actionDelete, id: first.id }).appearance;
  assert.equal(removed.themePresets.selected, null);
  assert.deepEqual(themeDefinition(removed), first.definition);
  assert.equal(removed.themePresets.entries[0].name, samples.expectedName);
  assert.equal(isThemePresetLibrary({
    selected: samples.selected,
    entries: [first, first]
  }), false);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(removed))), removed);
  assert.equal(isThemePresetLibrary(testData.sparsePresetLibrary()), false);
});

test(messages.logText("test.settings.theme-managed-background"), () => {
  const samples = testData.settingsThemeManagedBackground;
  const directory = mkdtempSync(join(tmpdir(), samples.temporaryThemeScope));
  const image = Uint8Array.from(Buffer.from(samples.from, "base64")).buffer;
  assert.deepEqual(themeImageDimensions(image), samples.expectedThemeImageDimensions());
  assert.equal(themeImageDimensions(new ArrayBuffer(image.byteLength)), null);
  let storage = openStorage(directory);
  try {
    const id = storage.appearance.commit(image);
    const value = { ...DEFAULT_APPEARANCE, backgroundImage: id };
    storage.appearance.save(value);
    const loaded = storage.appearance.read(id);
    assert.deepEqual(loaded, image);
    new Uint8Array(loaded).fill(samples.fill);
    assert.deepEqual(storage.appearance.read(id), image);
    storage.close();
    storage = openStorage(directory);
    assert.deepEqual(storage.appearance.read(id), image);
    const destination = join(directory, samples.relocatedDirectory);
    mkdirSync(destination);
    storage.relocate(destination);
    assert.deepEqual(storage.appearance.read(id), image);
    storage.appearance.save(DEFAULT_APPEARANCE);
    assert.throws(() => storage.appearance.read(id), errorId("error.theme.background.invalid"));
  } finally {
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.background-preview-reuse"), async () => {
  const samples = testData.settingsBackgroundPreviewReuse;
  const { encodeSplashImage } = load(join(root, "src/config/settings/splash/splash-image.js"));
  const { INITIAL_CROP } = load(join(root, "src/config/settings/image/icon-crop.js"));
  const png = Uint8Array.from(Buffer.from(samples.from, "base64")).buffer;
  const bytes = encodeSplashImage(png, { name: samples.name, crop: INITIAL_CROP });
  assert.ok(bytes);

  const slots = [];
  const pending = [];
  const drawn = [];
  const revoked = [];
  const failures = [];
  let cursor = 0;
  let id = samples.id;
  let reads = 0;
  let chunks = 0;
  let rejectRead = false;
  let nextUrl = 0;
  let deferredDecode;
  const react = {
    useRef(initial) {
      const index = cursor++;
      return slots[index] ??= { current: initial };
    },
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = initial;
      return [
        slots[index],
        (value) => {
          slots[index] = value;
        }
      ];
    },
    useEffect(effect, dependencies) {
      const index = cursor++;
      const previous = slots[index];
      if (previous && dependencies.every((value, offset) => Object.is(value, previous.dependencies[offset]))) return;
      pending.push({ index, effect, dependencies });
    }
  };
  const relative = "src/ui/client/images/appearance-image.js";
  const filename = join(root, relative);
  const require = createRequire(filename);
  const moduleExports = {};
  const substitutions = {
    react,
    "./binary-transfer": {
      sendBinary: () => undefined
    },
    "../state/transport": {
      reportIconFailure(error, reason) {
        failures.push({ error, reason });
      },
      desktop: {
        async readSplashImage() {
          reads += 1;
          if (rejectRead) throw new ApplicationFailure(samples.applicationFailure());
          return {
            ok: samples.ok,
            value: { id, byteLength: bytes.byteLength }
          };
        },
        async readSplashImageChunk() {
          chunks += 1;
          return { ok: samples.ok, value: bytes.slice(samples.slice) };
        },
        async reportClientFailure(failure) {
          failures.push(failure);
        }
      }
    },
    "../icons/crop": {
      drawIconCrop(canvas, _bitmap, _crop, target) {
        assert.equal(canvas.width, target.width);
        assert.equal(canvas.height, target.height);
        drawn.push(target);
        return true;
      }
    },
    "./image-source": {
      async loadImageSource() {
        return samples.returnedValue();
      },
      closeImageSource() {}
    }
  };

  class Image {
    async decode() {
      if (deferredDecode) await deferredDecode;
    }
  }

  compileFunction(readFileSync(filename, "utf8"), samples.previewModuleParameters())(moduleExports, (name) => Object.hasOwn(substitutions, name) ? substitutions[name] : require(name), {
    createElement: () => ({
      toBlob: (complete) => complete(new Blob([png]))
    })
  }, Image, {
    createObjectURL: () => `blob:fixture/${++nextUrl}`,
    revokeObjectURL: (url) => revoked.push(url)
  });
  const { useAppearanceImage } = /** @type {typeof import("../../../../../src/ui/client/images/appearance-image.js")} */ (moduleExports);

  function render(assetId, target) {
    cursor = samples.cursor;
    const result = useAppearanceImage(assetId, samples.splashImageField, target);
    const effects = pending.splice(samples.splice);
    for (const { index } of effects) slots[index]?.cleanup?.();
    for (const { index, effect, dependencies } of effects) slots[index] = { dependencies, cleanup: effect() };
    return result;
  }

  const flush = () => new Promise((resolve) => setImmediate(resolve));
  const first = samples.first();
  const second = samples.second();
  assert.equal(render(id, first), null);
  await flush();
  const original = render(id, first);
  assert.ok(original);
  assert.equal(render(id, second), null);
  await flush();
  const resized = render(id, second);
  assert.ok(resized);
  assert.notEqual(resized.url, original.url);
  assert.deepEqual(drawn, [first, second]);
  assert.deepEqual(revoked, [original.url]);
  assert.equal(reads, samples.expectedReadsAfterResize);
  assert.equal(chunks, samples.expectedChunksAfterResize);

  /** @type {(() => void) | undefined} */
  let finishDecode;
  deferredDecode = new Promise((resolve) => {
    finishDecode = () => resolve(undefined);
  });
  assert.equal(render(id, first), null);
  await flush();
  id = samples.replacementImageId;
  assert.equal(render(id, second), null);
  await flush();
  assert.ok(finishDecode);
  finishDecode();
  deferredDecode = undefined;
  await flush();
  const replacement = render(id, second);
  assert.ok(replacement);
  assert.equal(replacement.id, id);
  assert.equal(reads, samples.expectedReads);
  assert.equal(chunks, samples.expectedChunks);
  assert.equal(revoked.length, samples.expectedLength);

  id = samples.retryImageId;
  rejectRead = true;
  assert.equal(render(id, first), null);
  await flush();
  assert.equal(render(id, first), null);
  assert.equal(failures.length, samples.expectedReadFailureCount);
  assert.equal(failures[0].error, samples.expectedError);
  assert.equal(failures[0].reason.error.id, samples.expectedId);
  rejectRead = false;
  assert.equal(render(id, second), null);
  await flush();
  assert.ok(render(id, second));
  assert.equal(reads, samples.expectedReadsAfterRetry);
  assert.equal(chunks, samples.expectedChunksAfterRetry);
  assert.equal(render(samples.render, second), null);
  assert.equal(revoked.length, samples.expectedRevocationsAfterClear);
});

test(messages.logText("test.settings.theme-background-gif"), async () => {
  const samples = testData.settingsThemeBackgroundGif;
  const filename = join(root, "src/ui/client/images/gif.js");
  const require = createRequire(filename);
  const moduleExports = {};
  let decoderClosed = 0;
  let imageClosed = 0;
  let failFrame = false;

  class Decoder {
    static async isTypeSupported() {
      return true;
    }
    constructor({ data, transfer }) {
      assert.deepEqual(transfer, [data]);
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

  compileFunction(readFileSync(filename, "utf8"), samples.decoderModuleParameters())(moduleExports, require, Decoder, async () => {
    if (failFrame) throw new ApplicationFailure(samples.applicationFailure());
    return {
      close() {}
    };
  });
  const { openGifBuffer, openGif, decodeTimedGifFrame } = /** @type {typeof import("../../../../../src/ui/client/images/gif.js")} */ (moduleExports);
  const decoderBuffer = backgroundGifBytes();
  const source = await openGifBuffer(decoderBuffer);
  assert.ok(source);
  assert.equal(decoderBuffer.byteLength, samples.expectedDetachedBufferLength);
  const frame = await decodeTimedGifFrame(source, samples.firstDecodedFrameIndex);
  assert.equal(frame.duration, samples.expectedDuration);
  frame.bitmap.close();
  assert.equal(imageClosed, samples.expectedImageClosedAfterDecode);
  failFrame = true;
  await assert.rejects(decodeTimedGifFrame(source, samples.failedDecodeFrameIndex), errorId("error.app.icon.decode_failed"));
  assert.equal(imageClosed, samples.expectedImageClosed);
  source.decoder.close();
  assert.equal(decoderClosed, samples.expectedDecoderClosedAfterDecode);
  const file = new File([backgroundGifBytes()], samples.unnamedGifFilename, { type: GIF_MIME });
  const editable = await openGif(file);
  assert.ok(editable);
  assert.deepEqual(await editable.file.arrayBuffer(), backgroundGifBytes());
  editable.decoder.close();
  assert.equal(decoderClosed, samples.expectedDecoderClosed);

  const gif = backgroundGifBytes();
  const animated = encodeBackgroundGif(gif, samples.animatedFrameIndex, samples.animatedPlayback);
  const still = encodeBackgroundGif(gif, samples.stillFrameIndex, samples.stillPlayback);
  assert.ok(animated && still);
  assert.deepEqual(Array.from(new Uint8Array(animated).subarray(0, samples.animatedAssetHeader().length)), samples.animatedAssetHeader());
  assert.deepEqual(Array.from(new Uint8Array(still).subarray(0, samples.stillAssetHeader().length)), samples.stillAssetHeader());
  assert.deepEqual(decodeBackgroundAsset(animated), { mime: GIF_MIME, data: gif, metadata: samples.metadata(), frame: samples.frame, animated: samples.animated });
  assert.deepEqual(decodeBackgroundAsset(still), { mime: GIF_MIME, data: gif, metadata: samples.metadata(), frame: samples.expectedStillFrameIndex, animated: samples.animatedDisabled });
  assert.equal(encodeBackgroundGif(gif, samples.negativeFrameIndex, samples.stillPlayback), null);
  assert.equal(encodeBackgroundGif(gif, samples.outOfRangeFrameIndex, samples.stillPlayback), null);
  assert.equal(encodeBackgroundGif(backgroundGifBytes(singleFrameGifFixture), samples.animatedFrameIndex, samples.animatedPlayback), null);
  assert.ok(encodeBackgroundGif(backgroundGifBytes(singleFrameGifFixture), samples.animatedFrameIndex, samples.stillPlayback));
  assert.equal(decodeBackgroundAsset(animated.slice(samples.slice, samples.truncatedAssetEnd)), null);
  assert.equal(decodeBackgroundAsset(gif), null);
  assert.equal(decodeBackgroundAsset(new ArrayBuffer(animated.byteLength)), null);

  const directory = mkdtempSync(join(tmpdir(), samples.temporaryThemeScope));
  let storage = openStorage(directory);
  try {
    const animatedId = storage.appearance.commit(animated);
    const stillId = storage.appearance.commit(still);
    assert.notEqual(animatedId, stillId);
    assert.equal(storage.appearance.commit(animated), animatedId);
    const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, storage.appearance.save, undefined, undefined, undefined, undefined, undefined, storage.appearance.gifSelection);
    const first = updateTheme(application, { backgroundImage: animatedId });
    assertFixedLog(first.logs.find(({ message }) => message.id === "log.appearance.background.gif.animated.saved").message, "log.appearance.background.gif.animated.saved");
    assert.ok(!first.logs.some(({ message }) => message.id === "log.appearance.background.gif.animated.applied"));
    const projected = application.confirmAppearance(observeTheme(first));
    assertFixedLog(projected.logs.find(({ message }) => message.id === "log.appearance.background.gif.animated.applied").message, "log.appearance.background.gif.animated.applied");
    const preset = application.changeThemePreset({ expectedRevision: first.appearanceRevision, action: samples.action, name: samples.name });
    const retained = preset.appearance.themePresets.entries[0];
    assert.ok(retained);

    // The first save removed unreferenced assets; commit the still variant before selecting it.
    const selectedStillId = storage.appearance.commit(still);
    const selectedStill = updateTheme(application, { backgroundImage: selectedStillId });
    const saved = selectedStill.logs.find(({ message }) => message.id === "log.appearance.background.gif.still.saved");
    assert.deepEqual(saved?.message.params, samples.expectedParams());
    assertNaturalLog(saved.message);
    assert.ok(!selectedStill.logs.some(({ message }) => message.id === "log.appearance.background.gif.still.applied"));
    const confirmed = application.confirmAppearance(observeTheme(selectedStill));
    const applied = confirmed.logs.find(({ message }) => message.id === "log.appearance.background.gif.still.applied");
    assert.deepEqual(applied?.message.params, samples.expectedParams());
    assertNaturalLog(applied.message);
    assert.deepEqual(application.confirmAppearance(observeTheme(confirmed)), confirmed);
    storage.close();
    storage = openStorage(directory);
    assert.deepEqual(storage.appearance.read(selectedStillId), still);
    assert.deepEqual(storage.appearance.read(animatedId), animated);
    assert.deepEqual(storage.appearance.gifSelection(selectedStillId), samples.expectedGifSelection());
    assert.deepEqual(storage.appearance.gifSelection(animatedId), samples.expectedGifSelectionFrameAnimated());
    const destination = join(directory, samples.relocatedDirectory);
    mkdirSync(destination);
    storage.relocate(destination);
    assert.deepEqual(storage.appearance.read(selectedStillId), still);
    assert.deepEqual(storage.appearance.read(animatedId), animated);
    const withoutActive = { ...selectedStill.appearance, backgroundImage: samples.backgroundImage };
    storage.appearance.save(withoutActive);
    assert.throws(() => storage.appearance.read(selectedStillId), errorId("error.theme.background.invalid"));
    assert.deepEqual(storage.appearance.read(animatedId), animated);
    storage.appearance.save(DEFAULT_APPEARANCE);
    assert.throws(() => storage.appearance.read(animatedId), errorId("error.theme.background.invalid"));
  } finally {
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.theme-transfer-validation"), () => {
  const samples = testData.settingsThemeTransferValidation;
  const value = { version: THEME_TRANSFER.version, name: samples.name, definition: themeDefinition(DEFAULT_APPEARANCE), backgroundPng: samples.backgroundPng };
  for (const backgroundMode of BACKGROUND_MODES) {
    const transfer = {
      ...value,
      definition: { ...value.definition, backgroundMode }
    };
    assert.ok(isThemeTransfer(JSON.parse(JSON.stringify(transfer))));
  }
  assert.equal(isThemeTransfer({ ...value, version: THEME_TRANSFER.version + 1 }), false);
  assert.equal(isThemeTransfer({
    ...value,
    definition: { ...value.definition, backgroundImage: samples.backgroundImage }
  }), false);
  assert.equal(isThemeTransfer({
    ...value,
    definition: { ...value.definition, extra: samples.extra }
  }), false);
  assert.equal(isThemeTransfer({ ...value, backgroundPng: samples.backgroundPngOutsidePng }), false);
  assert.equal(themeTransferImage(value), null);

  const asset = encodeBackgroundGif(backgroundGifBytes(), samples.selectedGifFrame, samples.stillPlayback);
  assert.ok(asset);
  const gif = { version: THEME_TRANSFER.gifVersion, name: value.name, definition: value.definition, backgroundAsset: Buffer.from(asset).toString("base64") };
  const imported = JSON.parse(JSON.stringify(gif));
  assert.ok(isThemeTransfer(imported));
  const embedded = themeTransferImage(imported);
  assert.ok(embedded);
  assert.deepEqual(Uint8Array.from(Buffer.from(embedded, "base64")).buffer, asset);
  assert.equal(isThemeTransfer({ ...gif, version: THEME_TRANSFER.version }), false);
  assert.equal(isThemeTransfer({ ...gif, backgroundAsset: samples.backgroundAsset }), false);
  assert.equal(isThemeTransfer({ ...gif, backgroundAsset: samples.backgroundAssetNull }), false);
  assert.equal(isThemeTransfer({ ...gif, backgroundPng: samples.backgroundPng }), false);
});

test(messages.logText("test.settings.theme-contrast-layer"), () => {
  const samples = testData.settingsThemeContrastLayer;
  const application = createApplication(fixtureVersion);
  const original = updateTheme(application, samples.customBackgroundTheme());
  application.confirmAppearance(observeTheme(original));
  const enabled = updateTheme(application, samples.enableHighContrast());
  assert.deepEqual(enabled.appearance.customTheme, original.appearance.customTheme);
  assert.deepEqual(enabled.appearance.visuals, original.appearance.visuals);
  assertFixedLog(enabled.logs.find(({ message }) => message.id === "log.appearance.contrast.enabled.saved").message, "log.appearance.contrast.enabled.saved");
  for (const base of samples.baseCases()) {
    const colors = activeThemeColors(enabled.appearance, base);
    for (const role of samples.roleCases()) assert.ok(themeContrast(colors[role], colors.background) >= 4.5);
    assert.ok(themeContrast(colors["badge-foreground"], colors["badge-background"]) >= 4.5);
  }
  const applied = application.confirmAppearance(observeTheme(enabled));
  assertFixedLog(applied.logs.find(({ message }) => message.id === "log.appearance.contrast.enabled.applied").message, "log.appearance.contrast.enabled.applied");
  const disabled = updateTheme(application, samples.disableHighContrast());
  assert.deepEqual(disabled.appearance, original.appearance);
  assert.deepEqual(observeTheme(disabled).colors, original.appearance.customTheme.colors);
  const restored = application.confirmAppearance(observeTheme(disabled));
  assertFixedLog(restored.logs.find(({ message }) => message.id === "log.appearance.contrast.disabled.applied").message, "log.appearance.contrast.disabled.applied");
});
