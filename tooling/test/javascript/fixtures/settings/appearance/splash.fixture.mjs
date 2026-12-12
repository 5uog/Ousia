/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const splashCases = {
  settingsSplashContract: {
    fitSplashSize: () => ({ width: 4000, height: 2000 }),
    fitSplashSizeSecond: () => ({ x: -1920, y: 0, width: 1920, height: 1080 }),
    expectedFitSplashSize: () => ({ width: 1920, height: 960 }),
    fitSplashSizeWidthHeight: () => ({ width: 300, height: 450 }),
    fitSplashSizeSecondXYWidth: () => ({ x: 0, y: 0, width: 1920, height: 1080 }),
    expectedFitSplashSizeWidthHeight: () => ({ width: 300, height: 450 }),
    splashLogoSize: () => ({ width: 300, height: 450 }),
    splashLogoSizeWidthHeight: () => ({ width: 450, height: 300 }),
    animatedIconStyle: () => ({ width: 512, height: 256 }),
    animatedIconStyleSecond: () => ({ zoom: 1, rotation: 0, offsetX: 32, offsetY: -64 }),
    expectedAnimatedIconStyle: () => ({ width: "200%", height: "100%", left: "62.5%", top: "25%", transform: "translate(-50%, -50%) rotate(0deg)" }),
    splashCropTarget: () => ({ width: 640, height: 320 }),
    splashCropTargetWidthHeight: () => ({ width: 320, height: 640 }),
    expectedLandscape: () => ({ width: 256, height: 128 }),
    expectedPortrait: () => ({ width: 128, height: 256 }),
    cropGeometry: () => ({ width: 640, height: 320 }),
    rotation: 90,
    offsetX: 1000,
    offsetY: 1000,
    cropGeometryWidthHeight: () => ({ width: 320, height: 640 }),
    constrainCrop: () => ({ width: 320, height: 640 }),
    splashFrameDelay: 240000,
    splashFrameDelaySecond: 2,
    expectedSplashFrameDelay: /** @type {const} */ (120),
    splashFrameDelayValue60000: 60000,
    splashFrameDelaySecondValue05: 0.5,
    splashGifPasses: "source",
    splashGifPassesSecond: 2,
    expectedSplashGifPasses: /** @type {const} */ (3),
    splashGifPassesInfinite: "infinite",
    splashGifPassesSecondValue0: 0,
    splashGifPassesValue1: 1,
    splashGifPassesSecondValue9: 9,
    splashGifPassesValue3: 3,
    splashSize: () => ({ width: 360, height: 540 }),
    splashBackgroundMode: "color",
    splashBackgroundColor: "#123456",
    splashGifSpeed: 1.5,
    splashGifRepetition: 3,
    invalidCases: () => [
      {
        splashSize: { width: 0, height: 10 }
      },
      { splashGifSpeed: Infinity },
      { splashGifSpeed: 0 },
      { splashGifRepetition: 0 },
      { splashGifRepetition: 1.5 },
      { splashBackgroundMode: "image" },
      { splashBackgroundColor: "invalid" }
    ],
    expectedMap: () => ["log.splash.size.saved", "log.splash.background.color.saved", "log.splash.background.color.value", "log.splash.gif.speed.saved", "log.splash.gif.repetition.count.saved"],
    expectedAppearanceMessages: () => [],
    isRequest: "splashImageRead",
    input: "splashImage",
    inputBackgroundImage: "backgroundImage",
    isRequestSplashImageChunk: "splashImageChunk",
    inputFieldIdOffset: () => ({ field: "backgroundImage", id: "invalid", offset: 0 })
  }
};
