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
type OpacityParameters = {
  percent: number
};
export type NavigationDestinationReference = SidebarItemReference | {
  id: "ui.desktop.startupPage.category";
  params: {
    category: SidebarItemReference
  }
};
export type DesktopValueReference = NavigationDestinationReference | {
  id: Extract<MessageId, "ui.enabled" | "ui.disabled" | `ui.desktop.startupState.${string}` | `ui.desktop.closeBehavior.${string}` | "ui.desktop.display.primary" | "ui.desktop.display.previous" | "ui.desktop.inactiveOpacity.follow-active" | `ui.desktop.titleBar.${string}` | `ui.desktop.confirmationStyle.${string}`>
} | {
  id: "ui.desktop.dimensions";
  params: DimensionParameters
} | {
  id: "ui.desktop.display.identifier";
  params: DisplayIdentifierParameters
} | {
  id: "ui.desktop.opacity.percent";
  params: OpacityParameters
};
export type DesktopLogValueReference = NavigationDestinationReference | {
  id: Exclude<Extract<MessageId, `ui.log.value.${string}`>, "ui.log.value.display">
} | {
  id: "ui.log.value.display";
  params: DisplayIdentifierParameters
} | Extract<DesktopValueReference, {
  id: "ui.desktop.dimensions" | "ui.desktop.opacity.percent"
}>;

type OperationLabelReference = {
  id: Extract<MessageId, `ui.log.operation.${string}` | "ui.log.value.quit">
};
export type ThemeColorLabel = {
  id: Extract<MessageId, `ui.log.color.${string}`>
};
export type InterfaceLabelReference = {
  id: Extract<MessageId, `ui.interface.${string}` | `ui.sidebar.${string}`> & ParameterlessMessageId
};
export type SidebarItemReference = {
  id: Extract<ParameterlessMessageId, "ui.jobs" | "ui.logs" | "ui.settings" | "ui.sidebar.none" | `ui.settings.category.${string}` | "ui.appearance" | "ui.theme" | "ui.icon" | "ui.debug">
};

export type InterfaceValueReference = SidebarItemReference | {
  id: "ui.enabled" | "ui.disabled" | `ui.interface.scrollbars.${"auto" | "always"}` | `ui.interface.pageTransition.${"none" | "fade" | "slide"}` | `ui.sidebar.mode.${"labels" | "icons"}` | `ui.sidebar.placement.${"left" | "right"}` | "ui.interface.fontDefault" | "ui.interface.numericFont.monospace" | "ui.interface.numericFont.proportional" | `ui.interface.density.${"compact" | "standard" | "comfortable"}`
} | {
  id: "ui.sidebar.list";
  params: {
    first: SidebarItemReference;
    rest: InterfaceValueReference
  }
} | {
  id: "ui.interface.percent" | "ui.interface.pixels" | "ui.interface.milliseconds" | "ui.interface.multiplier";
  params: {
    value: number
  }
} | {
  id: "ui.interface.fontName";
  params: {
    value: string
  }
};

type ShortcutActionReference = SidebarItemReference | {
  id: Extract<MessageId, "ui.shortcuts.search" | "ui.shortcuts.calculate">
};

type SoundReference = {
  id: Extract<ParameterlessMessageId, `ui.notifications.sound.${string}`>
};

type RegionalReference = {
  id: Extract<ParameterlessMessageId, `ui.regional.${string}`>
};

export type LocalizedParameter = SoundReference | RegionalReference | ShortcutActionReference | InterfaceLabelReference | InterfaceValueReference | ThemeColorLabel | DesktopLabelReference | OperationLabelReference | DesktopValueReference | DesktopLogValueReference;

type DesktopSavedParameters = {
  setting: DesktopLabelReference;
  value: DesktopLogValueReference
};

type ThemeColorParameters = {
  color: ThemeColorLabel;
  value: string
};

type VisualParameters = {
  percent: number
};

type Parameters = {
  "log.notifications.sound.volume.saved": VisualParameters & {
    setting: SoundReference
  };
  "ui.notifications.sound.preview.label": {
    setting: SoundReference
  };
  "log.notifications.sound.selected": {
    setting: SoundReference;
    source: SoundReference
  };
  "log.notifications.quietHours.saved": {
    start: string;
    end: string
  };
  "log.regional.saved": {
    setting: RegionalReference;
    value: RegionalReference | string
  };
  "log.regional.applied": {
    setting: RegionalReference;
    value: RegionalReference | string
  };
  "log.search.limit.saved": {
    count: number
  };
  "ui.search.job": {
    kind: string;
    date: string
  };
  "ui.interface.multiplier": {
    value: number
  };
  "ui.version.full": {
    version: string
  };
  "ui.updates.release.heading": {
    version: string
  };
  "ui.desktop.startupPage.category": {
    category: SidebarItemReference
  };
  "ui.sidebar.reorder.item": {
    value: string
  };
  "ui.sidebar.hidden.item": {
    value: string
  };
  "ui.sidebar.favorites.removeItem": {
    value: string
  };
  "ui.sidebar.logs.unread": {
    count: number
  };
  "log.sidebar.applied": {
    setting: InterfaceLabelReference;
    value: InterfaceValueReference
  };
  "log.sidebar.width.adjusted": {
    requested: InterfaceValueReference;
    effective: InterfaceValueReference
  };
  "ui.sidebar.list": {
    first: SidebarItemReference;
    rest: InterfaceValueReference
  };
  "ui.interface.percent": {
    value: number
  };
  "ui.interface.milliseconds": {
    value: number
  };
  "ui.interface.pixels": {
    value: number
  };
  "ui.interface.fontName": {
    value: string
  };
  "log.interface.saved": {
    setting: InterfaceLabelReference;
    value: InterfaceValueReference
  };
  "log.interface.applied": {
    setting: InterfaceLabelReference;
    value: InterfaceValueReference
  };
  "log.interface.failed": {
    setting: InterfaceLabelReference
  };
  "ui.theme.transfer.difference": {
    before: string;
    after: string
  };
  "log.appearance.background.gif.still.saved": {
    frame: number
  };
  "log.appearance.background.gif.still.applied": {
    frame: number
  };
  "log.appearance.visual.glassTransparency.saved": VisualParameters;
  "log.appearance.visual.glassTransparency.applied": VisualParameters;
  "log.appearance.visual.glassBlur.saved": VisualParameters;
  "log.appearance.visual.glassBlur.applied": VisualParameters;
  "log.appearance.visual.shadowStrength.saved": VisualParameters;
  "log.appearance.visual.shadowStrength.applied": VisualParameters;
  "log.appearance.visual.cornerScale.saved": VisualParameters;
  "log.appearance.visual.cornerScale.applied": VisualParameters;
  "log.appearance.visual.backgroundBrightness.saved": VisualParameters;
  "log.appearance.visual.backgroundBrightness.applied": VisualParameters;
  "log.appearance.visual.backgroundBlur.saved": VisualParameters;
  "log.appearance.visual.backgroundBlur.applied": VisualParameters;
  "diagnostic.appearance.projection": {
    expected: string;
    observed: string
  };
  "log.appearance.color.saved": ThemeColorParameters;
  "log.appearance.color.applied": ThemeColorParameters;
  "log.appearance.color.reset.saved": {
    color: ThemeColorLabel
  };
  "log.appearance.color.reset.applied": {
    color: ThemeColorLabel
  };
  "log.appearance.schedule.saved": {
    lightHour: string;
    lightMinute: string;
    darkHour: string;
    darkMinute: string
  };
  "log.desktop.saved": DesktopSavedParameters;
  "log.desktop.applied": DesktopSavedParameters;
  "log.desktop.adjusted": {
    setting: DesktopLabelReference;
    stored: DesktopLogValueReference;
    effective: DesktopLogValueReference
  };
  "log.desktop.failed": {
    setting: DesktopLabelReference
  };
  "log.desktop.change.failed": {
    setting: DesktopLabelReference
  };
  "log.shortcuts.global.saved": {
    key: string
  };
  "log.shortcuts.global.applied": {
    key: string
  };
  "log.shortcuts.saved": {
    action: ShortcutActionReference;
    key: string
  };
  "log.shortcuts.cleared": {
    action: ShortcutActionReference
  };
  "log.settings.operation.failed": {
    operation: OperationLabelReference
  };
  "ui.desktop.display.identifier": DisplayIdentifierParameters;
  "ui.log.value.display": DisplayIdentifierParameters;
  "ui.desktop.dimensions": DimensionParameters;
  "ui.desktop.opacity.percent": OpacityParameters;
  "ui.setting.effective": {
    value: string
  };
  "log.splash.gif.frame.saved": {
    frame: number
  };
  "log.splash.gif.frame.applied": {
    frame: number
  };
  "log.splash.size.saved": DimensionParameters;
  "log.splash.size.applied": DimensionParameters;
  "log.splash.background.color.value": {
    value: string
  };
  "log.splash.gif.speed.saved": {
    value: number
  };
  "log.splash.gif.speed.applied": {
    value: number
  };
  "log.splash.gif.repetition.count.saved": {
    count: number
  };
  "log.splash.gif.repetition.count.applied": {
    count: number
  };
  "log.appearance.duration": {
    previous: number;
    current: number
  };
  "ui.updates.defer.action": {
    version: string
  };
  "ui.updates.defer.clear": {
    version: string
  };
  "ui.version.short": {
    version: string
  };
  "ui.jobs.help.rate": {
    minimumRate: string;
    annualRate: string
  };
  "ui.jobs.month_duration.one": {
    value: string
  };
  "ui.jobs.month_duration.other": {
    value: string
  };
  "ui.jobs.monthly_contribution": {
    amount: string;
    unit: string
  };
  "ui.jobs.history.conditions": {
    initial: string;
    contribution: string;
    rate: string;
    duration: string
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
