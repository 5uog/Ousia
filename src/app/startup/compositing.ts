/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { app } from "electron";
import { compositingFeatures } from "../../config/app/desktop/compositing";
import { CHROMIUM_FEATURE_SWITCH } from "../../constants/chromium";

type CommandLine = Pick<typeof app.commandLine, "getSwitchValue" | "appendSwitch">;

function featureNames(value: string) {
  return value.split(",").map((feature) => feature.trim().replace(/^\*/u, "").split(/[<:]/u, 1)[0]);
}

export function configureCompositing(commandLine: CommandLine, platform: string) {
  const enabled = commandLine.getSwitchValue(CHROMIUM_FEATURE_SWITCH.enabled);
  const disabled = commandLine.getSwitchValue(CHROMIUM_FEATURE_SWITCH.disabled);
  const explicit = new Set([...featureNames(enabled), ...featureNames(disabled)]);

  const required = compositingFeatures(platform).filter((feature) => !explicit.has(feature));
  if (!required.length) return;

  commandLine.appendSwitch(CHROMIUM_FEATURE_SWITCH.enabled, [enabled, ...required].filter(Boolean).join(","));
}
