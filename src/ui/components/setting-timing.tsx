/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { ApplicationTiming } from "../../config/settings/definition";
import type { Message, MessageId } from "../../config/shared/messages/types";

const TIMING_LABELS = {
  immediate: "ui.settings.timing.immediate",
  "next-startup": "ui.settings.timing.startup",
  "next-calculation": "ui.settings.timing.calculation"
} as const satisfies Record<ApplicationTiming, MessageId>;

export function SettingTiming({ timing, text }: { timing: ApplicationTiming; text: (message: Message) => string }) {
  return (<p className="setting-timing">{text({ id: TIMING_LABELS[timing] })}</p>);
}
