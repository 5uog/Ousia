/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type en from "../../ui/data/ui-en.json";
import type diagnosticEn from "./data/diagnostic-en.json";
export type Catalog = typeof en & typeof diagnosticEn;
export type MessageId = keyof Catalog;

type Parameters = {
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
type ParameterizedMessage<I extends keyof Parameters> = I extends keyof Parameters ? {
  id: I;
  params: Parameters[I]
} : never;
type ParameterlessMessage<I extends MessageId> = [I] extends [never] ? never : {
  id: I;
  params?: never
};
export type Message<I extends MessageId = MessageId> = ParameterizedMessage<Extract<I, keyof Parameters>> | ParameterlessMessage<Exclude<I, keyof Parameters>>;
export type ErrorId = Extract<MessageId, `error.${string}`>;
export type LogId = Extract<MessageId, `log.${string}`>;
