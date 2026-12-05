/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type en from "../../ui/data/ui-en.json";
import type diagnosticEn from "./data/diagnostic-en.json";

export type Catalog = typeof en & typeof diagnosticEn;
export type MessageId = keyof Catalog;

type DesktopLabelReference = {
  id: Exclude<Extract<MessageId, `ui.desktop.${string}` | "ui.show_taskbar" | "ui.show_dock" | "ui.keep_minimized_window">, "ui.desktop.dimensions" | "ui.desktop.display.identifier">
};
type DimensionParameters = {
  width: number;
  height: number
};
type DisplayIdentifierParameters = {
  identifier: number
};
export type DesktopValueReference = {
  id: Extract<MessageId, "ui.enabled" | "ui.disabled" | `ui.desktop.startupState.${string}` | `ui.desktop.closeBehavior.${string}` | "ui.desktop.display.primary" | "ui.desktop.display.previous">
} | {
  id: "ui.desktop.dimensions";
  params: DimensionParameters
} | {
  id: "ui.desktop.display.identifier";
  params: DisplayIdentifierParameters
};
type ErrorReference = {
  id: Extract<MessageId, `error.${string}`>
};
type OperationLabelReference = {
  id: DesktopLabelReference["id"] | Extract<MessageId, "ui.appearance" | "ui.icon" | "ui.icon.crop_preview" | "ui.icon.pick_image" | "ui.icon.edit_gif" | "ui.workspace" | "ui.restart" | "ui.quit" | "ui.settings" | "ui.storage.location" | "ui.storage.relocate" | "ui.debug.cache" | "ui.debug.info" | "ui.debug.copy" | "ui.debug.reset">
};
export type LocalizedParameter = OperationLabelReference | DesktopValueReference | ErrorReference;

type DesktopSavedParameters = {
  setting: DesktopLabelReference;
  value: DesktopValueReference
};

type Parameters = {
  "log.splash.animated": {
    seconds: number
  };
  "log.splash.static": {
    seconds: number
  };
  "log.appearance.presence.unverified": DesktopSavedParameters;
  "log.desktop.saved.immediate": DesktopSavedParameters;
  "log.desktop.saved.startup": DesktopSavedParameters;
  "log.desktop.saved.calculation": DesktopSavedParameters;
  "log.desktop.applied": DesktopSavedParameters;
  "log.desktop.adjusted": {
    setting: DesktopLabelReference;
    stored: DesktopValueReference;
    effective: DesktopValueReference
  };
  "log.desktop.deferred": DesktopSavedParameters;
  "log.desktop.failed": {
    setting: DesktopLabelReference;
    reason: ErrorReference
  };
  "log.settings.operation.failed": {
    operation: OperationLabelReference;
    reason: ErrorReference
  };
  "ui.desktop.display.identifier": DisplayIdentifierParameters;
  "ui.desktop.dimensions": DimensionParameters;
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
