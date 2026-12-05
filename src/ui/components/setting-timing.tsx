/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { ApplicationTiming } from "../../config/settings/definition";
import type { Message, MessageId } from "../../config/shared/messages/types";
import { ContextualHelp } from "./contextual-help";

const TIMING_LABELS = { immediate: "ui.settings.timing.immediate", "next-startup": "ui.settings.timing.startup", "next-calculation": "ui.settings.timing.calculation" } as const satisfies Record<ApplicationTiming, MessageId>;

export function SettingTiming({ timing, text, description, details }: {
  timing: ApplicationTiming;
  text: (message: Message) => string;
  description?: Message;
  details?: readonly string[]
}) {
  const timingText = text({ id: TIMING_LABELS[timing] });
  const detail = [...(description ? [text(description)] : []), timingText, ...(details ?? [])].join("\n\n");

  return (<ContextualHelp label={text({ id: "ui.help.info" })} description={detail} />);
}
