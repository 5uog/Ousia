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

test(messages.logText("test.settings.splash-contract"), () => {
  const { fitSplashSize, splashLogoSize, splashCropTarget, splashFrameDelay, splashGifPasses } = load(join(root, "src/config/settings/splash/splash.js"));
  const { isAppearance } = load(join(root, "src/config/settings/appearance/appearance.js"));
  const { appearanceMessages } = load(join(root, "src/config/settings/appearance/appearance-log.js"));
  const { splashSize, splashImage, splashBackgroundMode, splashBackgroundColor, splashBackgroundImage, splashGifSpeed, splashGifRepetition, ...legacy } = DEFAULT_APPEARANCE;

  assert.deepEqual(restoreAppearance(legacy), DEFAULT_APPEARANCE);

  assert.deepEqual(fitSplashSize({ width: 4000, height: 2000 }, { x: -1920, y: 0, width: 1920, height: 1080 }), { width: 1920, height: 960 });
  assert.deepEqual(fitSplashSize({ width: 300, height: 450 }, { x: 0, y: 0, width: 1920, height: 1080 }), { width: 300, height: 450 });
  assert.equal(splashLogoSize({ width: 300, height: 450 }), splashLogoSize({ width: 450, height: 300 }));

  const { cropGeometry, constrainCrop, INITIAL_CROP } = load(join(root, "src/config/settings/image/icon-crop.js"));
  const { animatedIconStyle } = load(join(root, "src/ui/client/icons/crop.js"));
  assert.deepEqual(animatedIconStyle({ width: 512, height: 256 }, { zoom: 1, rotation: 0, offsetX: 32, offsetY: -64 }), { width: "200%", height: "100%", left: "62.5%", top: "25%", transform: "translate(-50%, -50%) rotate(0deg)" });

  const landscape = splashCropTarget({ width: 640, height: 320 });
  const portrait = splashCropTarget({ width: 320, height: 640 });

  assert.deepEqual(landscape, { width: 256, height: 128 });
  assert.deepEqual(portrait, { width: 128, height: 256 });
  assert.equal(cropGeometry({ width: 640, height: 320 }, INITIAL_CROP, landscape).width, landscape.width);
  assert.equal(cropGeometry({ width: 640, height: 320 }, INITIAL_CROP, landscape).height, landscape.height);

  const rotated = { ...INITIAL_CROP, rotation: 90, offsetX: 1000, offsetY: 1000 };
  const geometry = cropGeometry({ width: 320, height: 640 }, rotated, landscape);
  assert.ok(Math.abs(geometry.width - 128) < Number.EPSILON * 1024);
  assert.ok(Math.abs(geometry.height - 256) < Number.EPSILON * 1024);

  const constrained = constrainCrop({ width: 320, height: 640 }, rotated, landscape);
  assert.ok(Math.abs(constrained.offsetX) < Number.EPSILON * 1024);
  assert.ok(Math.abs(constrained.offsetY) < Number.EPSILON * 1024);

  assert.equal(splashFrameDelay(240000, 2), 120);
  assert.equal(splashFrameDelay(60000, 0.5), 120);

  assert.equal(splashGifPasses("source", 2), 3);
  assert.equal(splashGifPasses("source", Infinity), Infinity);
  assert.equal(splashGifPasses("infinite", 0), Infinity);
  assert.equal(splashGifPasses(1, 9), 1);
  assert.equal(splashGifPasses(3, 0), 3);

  const changed = {
    ...DEFAULT_APPEARANCE,
    splashSize: { width: 360, height: 540 },
    splashBackgroundMode: "color",
    splashBackgroundColor: "#123456",
    splashGifSpeed: 1.5,
    splashGifRepetition: 3
  };
  assert.ok(isAppearance(changed));
  assert.deepEqual(restoreAppearance(changed), changed);

  for (const invalid of [
    {
      splashSize: { width: 0, height: 10 }
    },
    { splashGifSpeed: Infinity },
    { splashGifSpeed: 0 },
    { splashGifRepetition: 0 },
    { splashGifRepetition: 1.5 },
    { splashBackgroundMode: "image" },
    { splashBackgroundColor: "invalid" }
  ]) {
    assert.equal(isAppearance({ ...changed, ...invalid }), false);
  }

  const logged = appearanceMessages(DEFAULT_APPEARANCE, changed, process.platform);
  assert.deepEqual(logged.map(({ id }) => id), ["log.splash.size.saved", "log.splash.background.color.saved", "log.splash.background.color.value", "log.splash.gif.speed.saved", "log.splash.gif.repetition.count.saved"]);
  for (const message of logged) assertNaturalLog(message);
  assert.deepEqual(appearanceMessages(changed, changed, process.platform), []);

  assert.ok(isRequest("splashImageRead", { version: CONTRACT_VERSION, input: "splashImage" }));
  assert.equal(isRequest("splashImageRead", { version: CONTRACT_VERSION, input: "backgroundImage" }), false);
  assert.equal(isRequest("splashImageChunk", {
    version: CONTRACT_VERSION,
    input: { field: "backgroundImage", id: "invalid", offset: 0 }
  }), false);
});
