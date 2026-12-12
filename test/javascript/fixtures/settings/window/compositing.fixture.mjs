/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

const reuseRenderPasses = "AllowUndamagedNonrootRenderPassToSkip";
const bufferQueue = "BufferQueue";
const activation = "BypassOutdatedSurfaceActivation";
const join = ",";

export const compositingCases = {
  settingsCompositing: {
    existing: "ExistingFeature<Trial:parameter/value",
    emptySwitch: "",
    enabled: "enable-features",
    disabled: "disable-features",
    emptyWriteCount: 0,
    expectedWriteCount: 1,
    join,
    trialSuffix: "<Trial:parameter/value",
    platforms: [
      {
        platform: "darwin",
        expected: [activation]
      },
      {
        platform: "win32",
        expected: [reuseRenderPasses, bufferQueue, activation]
      },
      {
        platform: "linux",
        expected: [reuseRenderPasses, activation]
      }
    ],
    partialDisable: { platform: "win32", disabled: [bufferQueue, activation].join(join), expected: reuseRenderPasses }
  }
};
