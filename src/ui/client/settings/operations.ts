/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { SoundChange } from "../../../config/settings/notifications/sound";
import type { BadgeChange } from "../../../config/settings/notifications/badge";
import type { NotificationChange } from "../../../config/settings/notifications/desktop";
import type { RegionalChange } from "../../../config/settings/regional/preferences";
import type { SearchChange, SearchHistoryChange } from "../../../config/settings/operation/search";
import type { GlobalShortcutChange } from "../../../config/settings/operation/global-shortcut";
import type { ShortcutChange } from "../../../config/settings/operation/shortcuts";
import type { IconCommand, ApplicationIconState } from "../../../config/settings/image/application-icon";
import type { ThemePresetAction } from "../../../config/settings/theme/theme-presets";
import type { DesktopSettingId, DesktopValues } from "../../../config/settings/desktop/desktop";
import type { ThemeBackgroundEdit } from "../../../config/settings/theme/theme-background";
import type { SplashImageField } from "../../../config/settings/splash/splash";
import { sendBinary } from "../images/binary-transfer";
import { sendThemeBackground } from "../images/theme-background";
import type { Appearance } from "../../../config/settings/appearance/appearance";
import { useStorageSettings } from "./storage-settings";
import { useMaintenance } from "./maintenance";
import { confirmAction } from "../state/confirmation";
import { useCallback, useRef, useState } from "react";
import { sendApplicationIcon } from "../icons/preview";
import type { Result, Snapshot } from "../../../config/ipc/schemas/contract";
import { RENDERER_OPERATION } from "../../../config/ipc/operations/renderer-operation";
import { desktop, reportClientFailure, reportRendererOperation } from "../state/transport";

export function useDesktopActions(snapshot: Snapshot | null, appearance: Appearance, icon: ApplicationIconState, acceptSnapshot: (snapshot: Snapshot) => void) {
  const appearanceRevision = snapshot?.appearanceRevision;
  const [changing, setBusy] = useState(false);
  const storage = useStorageSettings();
  const maintenance = useMaintenance();
  const busy = changing || storage.changing || maintenance.working;
  const busyRef = useRef(false);

  const desktopSettings = snapshot?.desktopSettings;
  const runExclusive = useCallback(async (operation: () => Promise<boolean>) => {
    if (busyRef.current || busy) return false;

    busyRef.current = true;
    setBusy(true);

    try {
      return await operation();
    } catch (error) {
      reportClientFailure(error);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [busy]);

  const commitSetting = useCallback((operation: () => Promise<Result<Snapshot>>) => runExclusive(async () => {
    const result = await operation();
    if (result.ok) acceptSnapshot(result.value);
    return result.ok;
  }), [runExclusive, acceptSnapshot]);

  const change = useCallback(async (value: Appearance) => {
    if (appearanceRevision === undefined) return;
    await commitSetting(() => desktop.setAppearance({ expectedRevision: appearanceRevision, value }));
  }, [appearanceRevision, commitSetting]);

  const changeSplashImage = useCallback((field: SplashImageField, data: ArrayBuffer | null): Promise<boolean> => {
    if (appearanceRevision === undefined) return Promise.resolve(false);
    const expectedRevision = appearanceRevision;
    return commitSetting(() => data === null ? desktop.saveSplashImage({ field, expectedRevision, data }) : sendBinary(data, field, expectedRevision, desktop.uploadSplashImage, (reference) => desktop.saveSplashImage({ field, expectedRevision, data: reference })));
  }, [appearanceRevision, commitSetting]);

  const changeBackground = useCallback((edit: ThemeBackgroundEdit): Promise<boolean> => appearanceRevision === undefined ? Promise.resolve(false) : commitSetting(() => sendThemeBackground(appearanceRevision, edit)), [appearanceRevision, commitSetting]);

  const changePreset = useCallback((action: ThemePresetAction): Promise<boolean> => appearanceRevision === undefined ? Promise.resolve(false) : commitSetting(() => desktop.changeThemePreset({ expectedRevision: appearanceRevision, ...action })), [appearanceRevision, commitSetting]);

  const transferTheme = useCallback((action: "import" | "export", id: string | null): Promise<boolean> => {
    if (appearanceRevision === undefined) return Promise.resolve(false);
    const command = { expectedRevision: appearanceRevision, id };
    if (action === "import") return commitSetting(() => desktop.importTheme(command));
    return runExclusive(async () => {
      const result = await desktop.exportTheme(command);
      return result.ok && result.value;
    });
  }, [appearanceRevision, commitSetting, runExclusive]);

  const changeDesktop = useCallback(async <K extends DesktopSettingId,>(key: K, value: DesktopValues[K]) => {
    if (busyRef.current || appearanceRevision === undefined || !desktopSettings || busy) return;

    const hidingTray = key === "tray" && value === false;
    let reconcileTray = false;

    busyRef.current = true;
    setBusy(true);
    let current = { appearance, appearanceRevision, desktopSettings };

    function accept(result: Result<Snapshot>) {
      if (!result.ok) return false;

      current = result.value;
      acceptSnapshot(result.value);
      return true;
    }

    async function update<T extends DesktopSettingId>(setting: T, next: DesktopValues[T]) {
      const result = await desktop.setDesktopSetting({ key: setting, expectedRevision: current.desktopSettings[setting].record.revision, value: next });
      if (!accept(result)) return false;

      return current.desktopSettings[setting].application.status !== "failed";
    }

    try {
      if (hidingTray && (!current.appearance.showTaskbar || current.desktopSettings.closeBehavior.record.value === "tray" || current.desktopSettings.background.record.value === true)) {
        const accepted = await confirmAction("tray");
        if (accepted === false) reportRendererOperation(RENDERER_OPERATION.trayCancelled);
        if (!accepted) return;

        if (!accept(await desktop.snapshot())) return;

        reconcileTray = true;
      }

      if (hidingTray && reconcileTray) {
        if (!current.appearance.showTaskbar && !accept(await desktop.setAppearance({
          expectedRevision: current.appearanceRevision,
          value: { ...current.appearance, showTaskbar: true }
        }))) return;
        if (current.desktopSettings.closeBehavior.record.value === "tray" && !await update("closeBehavior", "quit")) return;
        if (current.desktopSettings.background.record.value === true && !await update("background", false)) return;
      }

      await update(key, value);
    } catch (error) {
      reportClientFailure(error);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [appearance, appearanceRevision, desktopSettings, busy, acceptSnapshot]);

  const changeIcon = useCallback(async (command: IconCommand): Promise<void> => {
    if (busyRef.current) return;

    busyRef.current = true;
    setBusy(true);

    try {
      const result = await sendApplicationIcon(command, icon.customRevision);
      if (result.ok) acceptSnapshot(result.value);
    } catch (error) {
      reportClientFailure(error);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [icon.customRevision, acceptSnapshot]);

  const changeSearchHistory = useCallback(async (change: SearchHistoryChange) => {
    try {
      const result = await desktop.changeSearchHistory(change);
      if (result.ok) acceptSnapshot(result.value);
      return result.ok;
    } catch (error) {
      reportClientFailure(error);
      return false;
    }
  }, [acceptSnapshot]);
  const changeBadge = useCallback((change: BadgeChange) => commitSetting(() => desktop.changeBadge(change)), [commitSetting]);
  const changeSound = useCallback((change: SoundChange) => commitSetting(() => desktop.changeSound(change)), [commitSetting]);
  const changeNotifications = useCallback((change: NotificationChange) => commitSetting(() => desktop.changeNotifications(change)), [commitSetting]);
  const changeRegional = useCallback((change: RegionalChange) => commitSetting(() => desktop.changeRegional(change)), [commitSetting]);
  const changeSearch = useCallback((change: SearchChange) => commitSetting(() => desktop.changeSearch(change)), [commitSetting]);
  const changeShortcut = useCallback((change: ShortcutChange) => commitSetting(() => desktop.changeShortcut(change)), [commitSetting]);
  const changeGlobalShortcut = useCallback((change: GlobalShortcutChange) => commitSetting(() => desktop.changeGlobalShortcut(change)), [commitSetting]);

  const exit = useCallback(async (restart: boolean) => {
    if (busyRef.current) return;

    busyRef.current = true;
    setBusy(true);

    try {
      await (restart ? desktop.restart() : desktop.quit());
    } catch (error) {
      reportClientFailure(error);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const quit = useCallback(() => void exit(false), [exit]);
  const restart = useCallback(() => void exit(true), [exit]);

  return { storage, maintenance, busy, change, changeSplashImage, changeBackground, changePreset, transferTheme, changeDesktop, changeIcon, changeBadge, changeNotifications, changeSound, changeRegional, changeSearchHistory, changeSearch, changeShortcut, changeGlobalShortcut, quit, restart };
}
