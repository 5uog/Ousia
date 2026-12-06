/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { isAppearance } from "./appearance";
import type { Appearance } from "./appearance";
import { DEFAULT_APPEARANCE, restoreAppearance } from "./defaults";
import { SIDEBAR_LOCATION } from "../interface/sidebar";
import { INTERFACE_LOCATION } from "../interface/interface";
import { SETTING_KEYS } from "../../storage/paths";
import type { ApplicationTiming, SettingCodec, SettingLocation } from "../definition";

export const APPEARANCE_STORAGE: SettingCodec<Appearance> = Object.freeze({
  key: SETTING_KEYS.appearance,
  defaultValue: DEFAULT_APPEARANCE,
  validate: isAppearance,
  restore: (raw) => {
    const value = restoreAppearance(raw);
    return value ? { ok: true, value } : { ok: false };
  }
});

export const APPEARANCE_SETTINGS = {
  presentation: {
    location: { category: "interface", section: "auxiliary" },
    timing: "immediate"
  },
  sidebar: { location: SIDEBAR_LOCATION, timing: "immediate" },
  typography: { location: INTERFACE_LOCATION, timing: "immediate" },
  language: {
    location: { category: "general", section: "language" },
    timing: "immediate"
  },
  theme: {
    location: { category: "theme", section: "management" },
    timing: "immediate"
  },
  themeSchedule: {
    location: { category: "theme", section: "management" },
    timing: "immediate"
  },
  customTheme: {
    location: { category: "theme", section: "management" },
    timing: "immediate"
  },
  visuals: {
    location: { category: "theme", section: "effects" },
    timing: "immediate"
  },
  backgroundImage: {
    location: { category: "theme", section: "background" },
    timing: "immediate"
  },
  backgroundMode: {
    location: { category: "theme", section: "background" },
    timing: "immediate"
  },
  themePresets: {
    location: { category: "theme", section: "management" },
    timing: "immediate"
  },
  highContrast: {
    location: { category: "theme", section: "accessibility" },
    timing: "immediate"
  },
  showTaskbar: {
    location: { category: "window", section: "display" },
    timing: "immediate"
  },
  splashSize: {
    location: { category: "splash", section: "basic" },
    timing: "next-startup"
  },
  splashImage: {
    location: { category: "splash", section: "appearance" },
    timing: "next-startup"
  },
  splashBackgroundMode: {
    location: { category: "splash", section: "appearance" },
    timing: "next-startup"
  },
  splashBackgroundColor: {
    location: { category: "splash", section: "appearance" },
    timing: "next-startup"
  },
  splashBackgroundImage: {
    location: { category: "splash", section: "appearance" },
    timing: "next-startup"
  },
  splashGifSpeed: {
    location: { category: "splash", section: "gif" },
    timing: "next-startup"
  },
  splashGifRepetition: {
    location: { category: "splash", section: "gif" },
    timing: "next-startup"
  },
  showSplash: {
    location: { category: "splash", section: "basic" },
    timing: "next-startup"
  },
  splashMinimumSeconds: {
    location: { category: "splash", section: "basic" },
    timing: "next-startup"
  },
  playSplashGif: {
    location: { category: "splash", section: "gif" },
    timing: "next-startup"
  }
} as const satisfies Record<keyof Appearance, Readonly<{
  location: SettingLocation;
  timing: ApplicationTiming
}>>;

export type AppearanceChange = Readonly<{
  expectedRevision: number;
  value: Appearance
}>;
