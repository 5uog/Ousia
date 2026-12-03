/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type en from "../../ui/data/ui-en.json";
import type diagnosticEn from "./data/diagnostic-en.json";
export type Catalog = typeof en & typeof diagnosticEn;
export type MessageId = keyof Catalog;
type Parameters = {
  "ui.icon.gif_too_large": {
    limit: number
  };
  "ui.icon.gif_frame": {
    frame: number;
    count: number
  };
  "ui.global.search": {
    product: string
  };
  "ui.open": {
    product: string
  };
  "ui.badge": {
    count: number
  }
};
export type Message<I extends MessageId = MessageId> = I extends keyof Parameters ? {
  id: I;
  params: Parameters[I]
} : {
  id: I;
  params?: never
};
export type ErrorId = Extract<MessageId, `error.${string}`>;
export type LogId = Extract<MessageId, `log.${string}`>;
