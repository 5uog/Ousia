/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { CONTRACT_VERSION, isRequest } from "../../fixtures/settings/ipc.fixture.mjs";
import { DEFAULT_APPEARANCE, restoreAppearance } from "../../fixtures/settings/appearance.fixture.mjs";
import { assertNaturalLog } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { splashCases as testData } from "../../fixtures/settings/appearance/splash.fixture.mjs";

test(messages.logText("test.settings.splash-contract"), () => {
  const samples = testData.settingsSplashContract;
  const { fitSplashSize, splashLogoSize, splashCropTarget, splashFrameDelay, splashGifPasses } = load(join(root, "src/config/settings/splash/splash.js"));
  const { isAppearance } = load(join(root, "src/config/settings/appearance/appearance.js"));
  const { appearanceMessages } = load(join(root, "src/config/settings/appearance/appearance-log.js"));
  const { splashSize, splashImage, splashBackgroundMode, splashBackgroundColor, splashBackgroundImage, splashGifSpeed, splashGifRepetition, ...legacy } = DEFAULT_APPEARANCE;

  assert.deepEqual(restoreAppearance(legacy), DEFAULT_APPEARANCE);

  assert.deepEqual(fitSplashSize(samples.fitSplashSize(), samples.fitSplashSizeSecond()), samples.expectedFitSplashSize());
  assert.deepEqual(fitSplashSize(samples.fitSplashSizeWidthHeight(), samples.fitSplashSizeSecondXYWidth()), samples.expectedFitSplashSizeWidthHeight());
  assert.equal(splashLogoSize(samples.splashLogoSize()), splashLogoSize(samples.splashLogoSizeWidthHeight()));

  const { cropGeometry, constrainCrop, INITIAL_CROP } = load(join(root, "src/config/settings/image/icon-crop.js"));
  const { animatedIconStyle } = load(join(root, "src/ui/client/icons/crop.js"));
  assert.deepEqual(animatedIconStyle(samples.animatedIconStyle(), samples.animatedIconStyleSecond()), samples.expectedAnimatedIconStyle());

  const landscape = splashCropTarget(samples.splashCropTarget());
  const portrait = splashCropTarget(samples.splashCropTargetWidthHeight());

  assert.deepEqual(landscape, samples.expectedLandscape());
  assert.deepEqual(portrait, samples.expectedPortrait());
  assert.equal(cropGeometry(samples.cropGeometry(), INITIAL_CROP, landscape).width, landscape.width);
  assert.equal(cropGeometry(samples.cropGeometry(), INITIAL_CROP, landscape).height, landscape.height);

  const rotated = { ...INITIAL_CROP, rotation: samples.rotation, offsetX: samples.offsetX, offsetY: samples.offsetY };
  const geometry = cropGeometry(samples.cropGeometryWidthHeight(), rotated, landscape);
  assert.ok(Math.abs(geometry.width - 128) < Number.EPSILON * 1024);
  assert.ok(Math.abs(geometry.height - 256) < Number.EPSILON * 1024);

  const constrained = constrainCrop(samples.constrainCrop(), rotated, landscape);
  assert.ok(Math.abs(constrained.offsetX) < Number.EPSILON * 1024);
  assert.ok(Math.abs(constrained.offsetY) < Number.EPSILON * 1024);

  assert.equal(splashFrameDelay(samples.splashFrameDelay, samples.splashFrameDelaySecond), samples.expectedSplashFrameDelay);
  assert.equal(splashFrameDelay(samples.splashFrameDelayValue60000, samples.splashFrameDelaySecondValue05), samples.expectedSplashFrameDelay);

  assert.equal(splashGifPasses(samples.splashGifPasses, samples.splashGifPassesSecond), samples.expectedSplashGifPasses);
  assert.equal(splashGifPasses(samples.splashGifPasses, Infinity), Infinity);
  assert.equal(splashGifPasses(samples.splashGifPassesInfinite, samples.splashGifPassesSecondValue0), Infinity);
  assert.equal(splashGifPasses(samples.splashGifPassesValue1, samples.splashGifPassesSecondValue9), 1);
  assert.equal(splashGifPasses(samples.splashGifPassesValue3, samples.splashGifPassesSecondValue0), samples.expectedSplashGifPasses);

  const changed = { ...DEFAULT_APPEARANCE, splashSize: samples.splashSize(), splashBackgroundMode: samples.splashBackgroundMode, splashBackgroundColor: samples.splashBackgroundColor, splashGifSpeed: samples.splashGifSpeed, splashGifRepetition: samples.splashGifRepetition };
  assert.ok(isAppearance(changed));
  assert.deepEqual(restoreAppearance(changed), changed);

  for (const invalid of samples.invalidCases()) {
    assert.equal(isAppearance({ ...changed, ...invalid }), false);
  }

  const logged = appearanceMessages(DEFAULT_APPEARANCE, changed, process.platform);
  assert.deepEqual(logged.map(({ id }) => id), samples.expectedMap());
  for (const message of logged) assertNaturalLog(message);
  assert.deepEqual(appearanceMessages(changed, changed, process.platform), samples.expectedAppearanceMessages());

  assert.ok(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: samples.input }));
  assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: samples.inputBackgroundImage }), false);
  assert.equal(isRequest(samples.isRequestSplashImageChunk, { version: CONTRACT_VERSION, input: samples.inputFieldIdOffset() }), false);
});
