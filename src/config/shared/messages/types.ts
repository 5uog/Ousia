/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type en from "../../ui/data/ui-en.json";
import type diagnosticEn from "./data/diagnostic-en.json";

export type Catalog = typeof en & typeof diagnosticEn;
export type MessageId = keyof Catalog;

type Parameters = {
  "log.splash.animated": {
    seconds: number
  };
  "log.splash.static": {
    seconds: number
  };
  "log.app.icon.selection.saved": {
    selection: string;
    revision: number
  };
  "log.app.icon.edit.saved": {
    revision: number;
    animated: string;
    sidebar: string
  };
  "log.appearance.presence.applied": {
    value: string
  };
  "log.appearance.presence.unverified": {
    value: string
  };
  "log.appearance.language.applied": {
    value: string;
    revision: number
  };
  "log.appearance.theme.applied": {
    value: string;
    revision: number
  };
  "log.desktop.saved": {
    setting: string;
    value: string;
    revision: number;
    timing: string
  };
  "log.desktop.applied": {
    setting: string;
    stored: string;
    effective: string;
    revision: number
  };
  "log.desktop.deferred": {
    setting: string;
    revision: number
  };
  "log.navigation.changed": {
    previousPage: string;
    previousCategory: string;
    page: string;
    category: string
  };
  "ui.desktop.dimensions": {
    width: number;
    height: number
  };
  "ui.setting.effective": {
    value: string
  };
  "log.appearance.duration": {
    previous: number;
    current: number
  };
  "ui.version.short": {
    version: string
  };
  "ui.jobs.help.rate": {
    minimumRate: string;
    annualRate: string
  };
  "ui.jobs.help.months": {
    minimum: string;
    maximum: string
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

export type ParameterlessMessageId = Exclude<MessageId, keyof Parameters>;

type ParameterizedMessage<I extends keyof Parameters> = I extends keyof Parameters ? {
  id: I;
  params: Parameters[I]
} : never;

type ParameterlessMessage<I extends MessageId> = [I] extends [never] ? never : {
  id: I;
  params?: never
};
export type Message<I extends MessageId = MessageId> = ParameterizedMessage<Extract<I, keyof Parameters>> | ParameterlessMessage<Extract<I, ParameterlessMessageId>>;
export type ErrorId = Extract<MessageId, `error.${string}`>;
export type LogId = Extract<MessageId, `log.${string}`>;
