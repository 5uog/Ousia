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
import type { Result, Snapshot } from "../../../config/ipc/contract";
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
  const change = useCallback(async (value: Appearance) => {
    if (busyRef.current || appearanceRevision === undefined || busy) return;

    busyRef.current = true;
    setBusy(true);

    try {
      const result = await desktop.setAppearance({ expectedRevision: appearanceRevision, value });
      if (result.ok) acceptSnapshot(result.value);
    } catch (error) {
      reportClientFailure(error);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [appearanceRevision, busy, acceptSnapshot]);

  const changeSplashImage = useCallback(async (field: SplashImageField, data: ArrayBuffer | null): Promise<boolean> => {
    if (busyRef.current || appearanceRevision === undefined || busy) return false;

    busyRef.current = true;
    setBusy(true);

    try {
      const expectedRevision = appearanceRevision;
      const result = data === null ? await desktop.saveSplashImage({ field, expectedRevision, data }) : await sendBinary(data, field, expectedRevision, desktop.uploadSplashImage, (reference) => desktop.saveSplashImage({ field, expectedRevision, data: reference }));

      if (result.ok) acceptSnapshot(result.value);
      return result.ok;
    } catch (error) {
      reportClientFailure(error);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [appearanceRevision, busy, acceptSnapshot]);

  const changeBackground = useCallback(async (edit: ThemeBackgroundEdit): Promise<boolean> => {
    if (busyRef.current || appearanceRevision === undefined || busy) return false;

    busyRef.current = true;
    setBusy(true);

    try {
      const result = await sendThemeBackground(appearanceRevision, edit);

      if (result.ok) acceptSnapshot(result.value);
      return result.ok;
    } catch (error) {
      reportClientFailure(error);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [appearanceRevision, busy, acceptSnapshot]);

  const changePreset = useCallback(async (action: ThemePresetAction): Promise<boolean> => {
    if (busyRef.current || appearanceRevision === undefined || busy) return false;

    busyRef.current = true;
    setBusy(true);
    try {
      const result = await desktop.changeThemePreset({ expectedRevision: appearanceRevision, ...action });
      if (result.ok) acceptSnapshot(result.value);
      return result.ok;
    } catch (error) {
      reportClientFailure(error);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [appearanceRevision, busy, acceptSnapshot]);

  const transferTheme = useCallback(async (action: "import" | "export", id: string | null): Promise<boolean> => {
    if (busyRef.current || appearanceRevision === undefined || busy) return false;

    busyRef.current = true;
    setBusy(true);
    try {
      const command = { expectedRevision: appearanceRevision, id };
      if (action === "export") {
        const result = await desktop.exportTheme(command);
        return result.ok && result.value;
      }

      const result = await desktop.importTheme(command);
      if (result.ok) acceptSnapshot(result.value);
      return result.ok;
    } catch (error) {
      reportClientFailure(error);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [appearanceRevision, busy, acceptSnapshot]);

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

  const commitSetting = useCallback(async (operation: () => ReturnType<typeof desktop.changeShortcut>) => {
    if (busyRef.current || busy) return false;

    busyRef.current = true;
    setBusy(true);

    try {
      const result = await operation();
      if (result.ok) acceptSnapshot(result.value);
      return result.ok;
    } catch (error) {
      reportClientFailure(error);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [busy, acceptSnapshot]);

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
