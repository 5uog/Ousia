/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type en from "../../ui/data/ui-en.json";
import type diagnosticEn from "./data/diagnostic-en.json";

export type Catalog = typeof en & typeof diagnosticEn;
export type MessageId = keyof Catalog;

export type DesktopLabelReference = {
  id: Extract<MessageId, `ui.log.subject.${string}`>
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
export type DesktopLogValueReference = {
  id: Exclude<Extract<MessageId, `ui.log.value.${string}`>, "ui.log.value.display">
} | {
  id: "ui.log.value.display";
  params: DisplayIdentifierParameters
} | Extract<DesktopValueReference, {
  id: "ui.desktop.dimensions"
}>;

type OperationLabelReference = {
  id: Extract<MessageId, `ui.log.operation.${string}` | "ui.log.value.quit">
};
export type LocalizedParameter = DesktopLabelReference | OperationLabelReference | DesktopValueReference | DesktopLogValueReference | ErrorReference;

type DesktopSavedParameters = {
  setting: DesktopLabelReference;
  value: DesktopLogValueReference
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
    stored: DesktopLogValueReference;
    effective: DesktopLogValueReference
  };
  "log.desktop.deferred": DesktopSavedParameters;
  "log.desktop.failed": {
    setting: DesktopLabelReference;
    reason: ErrorReference
  };
  "log.desktop.change.failed": {
    setting: DesktopLabelReference;
    reason: ErrorReference
  };
  "log.settings.operation.failed": {
    operation: OperationLabelReference;
    reason: ErrorReference
  };
  "ui.desktop.display.identifier": DisplayIdentifierParameters;
  "ui.log.value.display": DisplayIdentifierParameters;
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
