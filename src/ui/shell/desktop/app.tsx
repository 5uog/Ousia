/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { jobSearchId } from "../../../config/ui/navigation/search-history";
import type { SearchChange, SearchHistoryChange } from "../../../config/settings/operation/search";
import { useShortcuts } from "../../client/presentation/shortcuts";
import type { GlobalShortcutChange } from "../../../config/settings/operation/global-shortcut";
import type { ShortcutChange } from "../../../config/settings/operation/shortcuts";
import { projectAttribute } from "../../client/presentation/style-projection";
import { RENDERER_OPERATION } from "../../../config/ipc/operations/renderer-operation";
import { useCallback, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { DEFAULT_ICON } from "../../../config/settings/image/application-icon";
import type { IconCommand } from "../../../config/settings/image/application-icon";
import { LOGO_URL } from "../../../config/ui/assets";
import { sendApplicationIcon, useApplicationIconPreview } from "../../client/icons/preview";
import type { ThemePresetAction } from "../../../config/settings/theme/theme-presets";
import { DEFAULT_APPEARANCE } from "../../../config/settings/appearance/defaults";
import type { DesktopSettingId, DesktopValues } from "../../../config/settings/desktop/desktop";
import { EMPTY_THEME_COLORS } from "../../../config/settings/theme/theme-colors";
import type { ThemeColors } from "../../../config/settings/theme/theme-colors";
import type { ThemeBackgroundEdit } from "../../../config/settings/theme/theme-background";
import type { SplashImageField } from "../../../config/settings/splash/splash";
import { sendBinary } from "../../client/images/binary-transfer";
import { observeBackground, projectBackground, sendThemeBackground, useThemeBackground } from "../../client/images/theme-background";
import { useLocalFonts } from "../../client/presentation/local-fonts";
import type { InterfaceObservation } from "../../../config/settings/interface/interface";
import { DEFAULT_FONT, numericFontFamily, sameInterfaceObservation } from "../../../config/settings/interface/interface";
import type { SidebarObservation } from "../../../config/settings/interface/sidebar";
import type { GeometryMeasurements } from "../../client/presentation/geometry";
import { observeSidebar } from "../../client/presentation/sidebar";
import { observeHeader } from "../../client/presentation/header";
import { observeTitleBar } from "../../client/presentation/title-bar";
import { observeFieldFocus } from "../../client/presentation/focus";
import { motionSuppressed } from "../../../config/settings/interface/presentation";
import { readReducedMotion, subscribeReducedMotion } from "../../client/presentation/system-motion";
import { useWindowActivity } from "../../client/presentation/window-activity";
import { MotionContext, PresentationContext } from "../../client/presentation/presentation-context";
import { PRESENTATION_PROJECTION } from "../../../config/ui/presentation/presentation";
import { projectPresentation, observePresentation } from "../../client/presentation/presentation";
import { StatusBar } from "../../components/navigation/status-bar";
import { observeInterface, projectInterface, projectInterfaceAttributes } from "../../client/presentation/interface";
import { observeTheme, observeThemeVisuals, projectTheme, projectThemeVisuals, readHighContrast, readThemeDefaults } from "../../client/presentation/theme";
import type { CustomTheme } from "../../../config/settings/theme/custom-theme";
import { activeThemeColors, effectiveThemeBackground, effectiveThemeVisuals, resolveTheme, sameAppearanceProjection } from "../../../config/settings/theme/theme";
import type { AppearanceProjection } from "../../../config/settings/theme/theme";
import type { Appearance, Theme } from "../../../config/settings/appearance/appearance";
import { DEFAULT_PAGE, LOG_PAGE, PAGES, settingsCategoryTarget } from "../../../config/ui/navigation/navigation";
import type { Result, Snapshot } from "../../../config/ipc/contract";
import type { NavigationIntent } from "../../../config/ui/navigation/navigation";
import { translate } from "../../../config/shared/messages/catalog";
import type { Message } from "../../../config/shared/messages/types";
import { useStorageSettings } from "../../client/settings/storage-settings";
import { useMaintenance } from "../../client/settings/maintenance";
import { useDesktop } from "../../client/state/desktop-state";
import { desktop, reportClientFailure, reportRendererOperation } from "../../client/state/transport";
import { useLogView } from "../../client/state/log-state";
import { SettingsCategorySelect } from "../../components/navigation/settings-category";
import { Sidebar } from "../../components/navigation/navigation";
import { ReleaseNotesDialog } from "../../components/overlays/release-notes";
import { ConfirmationDialog } from "../../components/overlays/confirmation";
import { confirmAction } from "../../client/state/confirmation";
import type { ConfirmationRequest } from "../../../config/app/desktop/dialog";
import { LayoutGridOverlay } from "../../components/overlays/layout-grid-overlay";
import { JobsPage } from "../../pages/jobs";
import { Settings } from "../../pages/settings";
import { Logs, LogToolbar } from "../../pages/logs";

type ProjectionObservation = (sidebar?: SidebarObservation | null, measurements?: GeometryMeasurements, presentation?: ReturnType<typeof observePresentation>) => void;

export function App() {
  const state = useDesktop();
  const { snapshot } = state;
  const ready = snapshot !== null;

  const [target, setTarget] = useState<{
    id: string;
    request: number;
    revision: number;
    page: Snapshot["page"];
    category: Snapshot["settingsCategory"]
  } | null>(null);
  const navigationRequest = useRef(0);

  const lastInterfaceReport = useRef<InterfaceObservation | null>(null);
  const projectionObservation = useRef<ProjectionObservation | null>(null);
  const refreshObservation = useRef<(() => void) | null>(null);
  const lastAppearanceReport = useRef<AppearanceProjection | null>(null);
  const [themePreview, setThemePreview] = useState<CustomTheme | null>(null);
  const [themeDefaults, setThemeDefaults] = useState<Readonly<Record<Theme, ThemeColors>>>({ dark: EMPTY_THEME_COLORS, light: EMPTY_THEME_COLORS });

  const [changing, setBusy] = useState(false);
  const storage = useStorageSettings();
  const maintenance = useMaintenance();
  const busy = changing || storage.changing || maintenance.working;
  const busyRef = useRef(false);
  const [confirmation, setConfirmation] = useState<ConfirmationRequest | null>(null);
  const confirmationRef = useRef<number | null>(null);

  useLayoutEffect(() => desktop.subscribeConfirmation((request) => {
    confirmationRef.current = request.id;
    setConfirmation(request);
  }), []);
  const [debugOutline, setDebugOutline] = useState(false);
  const [debugGrid, setDebugGrid] = useState(false);
  const previousDebugOutline = useRef(false);
  const appliedDebugGrid = useRef(false);

  const logView = useLogView();
  const appearance = snapshot?.appearance ?? DEFAULT_APPEARANCE;
  const active = useWindowActivity();
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, readReducedMotion);
  const ambientMotionAllowed = !motionSuppressed(appearance.presentation, active, reducedMotion);
  const motionEnabled = appearance.presentation.uiAnimations && ambientMotionAllowed;
  const backgroundId = effectiveThemeBackground(appearance);
  const loadedBackground = useThemeBackground(appearance.backgroundImage);
  const background = appearance.highContrast ? null : loadedBackground;
  const icon = snapshot?.applicationIcon ?? DEFAULT_ICON;
  const iconPreview = useApplicationIconPreview(icon.customRevision);
  const page = snapshot?.page ?? DEFAULT_PAGE;
  const projectionRevision = snapshot?.projectionRevision;
  const appearanceRevision = snapshot?.appearanceRevision;
  const { uiScale, fontFamily, fontSize, numericFont, density } = appearance.typography;
  const customFonts = appearance.typography.fontFamily !== DEFAULT_FONT || numericFontFamily(appearance.typography.numericFont) !== null;
  const localFonts = useLocalFonts(ready && (customFonts || (page === "settings" && snapshot?.settingsCategory === "interface")));
  const resolvedTheme = snapshot?.resolvedTheme ?? resolveTheme(DEFAULT_APPEARANCE, false);
  const activeThemePreview = !appearance.highContrast && page === "settings" && snapshot?.settingsCategory === "theme" ? themePreview : null;
  const language = appearance.language;
  const presenceLabel = snapshot?.presenceLabel;
  const text = useCallback((message: Message) => translate(language, message.id === "ui.show_taskbar" && presenceLabel ? { id: presenceLabel } : message), [language, presenceLabel]);
  const { contextHelp, tooltips, tooltipDelay } = appearance.presentation;
  const presentationContext = useMemo(() => ({ contextHelp, tooltips, tooltipDelay }), [contextHelp, tooltips, tooltipDelay]);
  const motionContext = useMemo(() => ({ motionEnabled, ambientMotionAllowed }), [motionEnabled, ambientMotionAllowed]);

  useLayoutEffect(() => observeFieldFocus(document.documentElement), []);

  useLayoutEffect(() => {
    setThemeDefaults(readThemeDefaults(document.documentElement));
  }, []);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const typography = { uiScale, fontFamily, fontSize, numericFont, density };
    let projectedTypography: ReturnType<typeof projectInterface> | null = null;
    if (appearanceRevision !== undefined) {
      try {
        projectedTypography = projectInterface(root, typography, localFonts.families);
      } catch {
        reportClientFailure();
      }
    }

    projectTheme(root, activeThemePreview?.colors ?? activeThemeColors(appearance, resolvedTheme));
    projectThemeVisuals(root, effectiveThemeVisuals(appearance));
    projectAttribute(root, "lang", appearance.language);
    projectAttribute(root, "data-theme", activeThemePreview?.base ?? resolvedTheme);
    projectAttribute(root, "data-high-contrast", String(appearance.highContrast));
    projectAttribute(document.body, "data-sidebar-placement", appearance.sidebar.placement);
    projectAttribute(document.body, "data-active-tab", page);
    if (appearanceRevision !== undefined) {
      projectInterfaceAttributes(root, typography);
      projectPresentation(root, appearance.presentation, active, reducedMotion);
    }
    projectBackground(root, background, appearance.backgroundMode);
    let appearanceObserved = false;

    function observe(sidebar?: SidebarObservation | null, measurements?: GeometryMeasurements, presentation?: ReturnType<typeof observePresentation>) {
      try {
        if (!appearanceObserved && projectionRevision !== undefined && !activeThemePreview && (backgroundId === null || background !== null)) {
          const style = measurements?.style(root) ?? getComputedStyle(root);
          const observation = observeTheme(style);
          const visuals = observeThemeVisuals(style);
          const backgroundProjection = observeBackground(root, background);
          const projected: AppearanceProjection = { revision: projectionRevision, language: root.lang as Appearance["language"], theme: observation.theme, colors: observation.colors, visuals, highContrast: readHighContrast(style), ...backgroundProjection };
          appearanceObserved = true;
          if (!lastAppearanceReport.current || !sameAppearanceProjection(lastAppearanceReport.current, projected)) {
            lastAppearanceReport.current = projected;
            void desktop.confirmAppearance(projected).catch(reportClientFailure);
          }
        }

        if (appearanceRevision === undefined || projectedTypography === null || !sidebar || !presentation || !measurements || (customFonts && localFonts.families === null)) return;

        const report = { revision: appearanceRevision, values: observeInterface(measurements.style(root), projectedTypography), sidebar, presentation: presentation.read(measurements) };
        if (lastInterfaceReport.current && sameInterfaceObservation(lastInterfaceReport.current, report)) return;

        lastInterfaceReport.current = report;
        void desktop.confirmInterface(report).then((result) => {
          if (!result.ok && lastInterfaceReport.current === report) lastInterfaceReport.current = null;
        }).catch(() => {
          if (lastInterfaceReport.current === report) lastInterfaceReport.current = null;
          reportClientFailure();
        });
      } catch {
        reportClientFailure();
      }
    }

    projectionObservation.current = observe;
    if (appearanceRevision === undefined) observe();
    else refreshObservation.current?.();
  }, [appearanceRevision, projectionRevision, appearance, resolvedTheme, activeThemePreview, backgroundId, background, uiScale, fontFamily, fontSize, numericFont, density, customFonts, localFonts.families, active, reducedMotion, page]);

  useLayoutEffect(() => {
    if (!ready) return;

    const root = document.documentElement;
    const presentation = observePresentation(root, appearance.presentation, active, reducedMotion, (): void => observation.schedule());
    const observation = observeSidebar(root, appearance.sidebar, (sidebar, measurements) => projectionObservation.current?.(sidebar, measurements, presentation));
    refreshObservation.current = () => {
      presentation.refresh();
      observation.refresh();
    };
    return () => {
      refreshObservation.current = null;
      observation.disconnect();
      presentation.disconnect();
    };
  }, [ready, appearance.sidebar, appearance.presentation, active, reducedMotion]);

  useLayoutEffect(() => {
    if (!ready) return;

    return observeHeader(document.documentElement);
  }, [ready]);

  useLayoutEffect(() => {
    document.body.classList.toggle("debug-outline", debugOutline);

    if (previousDebugOutline.current !== debugOutline) {
      previousDebugOutline.current = debugOutline;
      reportRendererOperation(debugOutline ? RENDERER_OPERATION.outlineEnabled : RENDERER_OPERATION.outlineDisabled);
    }

    return () => {
      document.body.classList.remove("debug-outline");
    };
  }, [debugOutline]);

  useLayoutEffect(() => {
    if (!debugGrid && appliedDebugGrid.current) {
      appliedDebugGrid.current = false;
      reportRendererOperation(RENDERER_OPERATION.gridDisabled);
    }
  }, [debugGrid]);

  useLayoutEffect(() => {
    if (!snapshot) return;
    const panel = document.querySelector(`[data-panel="${snapshot.page}"]`);
    if (!panel || (snapshot.page === "settings" && !document.getElementById(settingsCategoryTarget(snapshot.settingsCategory)))) {
      reportClientFailure();
      return;
    }

    void desktop.ready({ page: snapshot.page, category: snapshot.settingsCategory }).catch(reportClientFailure);
  }, [ready]);

  useLayoutEffect(() => {
    if (!ready) return;

    const { windowControlsOverlay } = navigator as Navigator & {
      windowControlsOverlay?: Parameters<typeof observeTitleBar>[0]
    };
    return observeTitleBar(windowControlsOverlay);
  }, [ready]);

  const searchHandled = useCallback((request: number) => setTarget((current) => current?.request === request ? null : current), []);
  const focusReady = target !== null && snapshot !== null && snapshot.revision >= target.revision;
  const settingsCategory = snapshot?.settingsCategory;

  useLayoutEffect(() => {
    if (!target || !focusReady || jobSearchId(target.id) !== null) return;

    let active = true;
    const panel = document.querySelector<HTMLElement>(PRESENTATION_PROJECTION.pagePanel);
    const animations = panel?.getAnimations().filter((animation) => animation instanceof CSSAnimation && Object.values(PRESENTATION_PROJECTION.pageAnimations).some((name) => name === animation.animationName)) ?? [];
    const request = navigationRequest.current;

    function focus() {
      if (!active || request !== navigationRequest.current || !target) return;

      const element = document.getElementById(target.id);
      if (element && page === target.page && settingsCategory === target.category) {
        element.scrollIntoView({ block: "center" });
        element.focus();
      }

      setTarget(null);
    }

    if (motionEnabled && animations.length) void Promise.allSettled(animations.map((animation) => animation.finished)).then(focus);
    else focus();

    return () => {
      active = false;
    };
  }, [focusReady, page, settingsCategory, target, motionEnabled]);

  const acceptSnapshot = state.accept;
  const searchRevision = snapshot?.search.preferencesRevision;
  const effectiveSearchRevision = snapshot?.search.effectiveRevision;

  useLayoutEffect(() => {
    if (searchRevision === undefined || searchRevision === effectiveSearchRevision) return;

    void desktop.observeSearch(searchRevision).then((result) => {
      if (result.ok) acceptSnapshot(result.value);
    }).catch(reportClientFailure);
  }, [searchRevision, effectiveSearchRevision, acceptSnapshot]);

  const desktopSettings = snapshot?.desktopSettings;
  const change = useCallback(async (value: Appearance) => {
    if (busyRef.current || appearanceRevision === undefined || busy) return;

    busyRef.current = true;
    setBusy(true);

    try {
      const result = await desktop.setAppearance({ expectedRevision: appearanceRevision, value });
      if (result.ok) acceptSnapshot(result.value);
    } catch {
      reportClientFailure();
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
    } catch {
      reportClientFailure();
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
    } catch {
      reportClientFailure();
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
    } catch {
      reportClientFailure();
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
    } catch {
      reportClientFailure();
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
    } catch {
      reportClientFailure();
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
    } catch {
      reportClientFailure();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [icon.customRevision, acceptSnapshot]);

  const navigate = useCallback(async (next: NavigationIntent, focusTarget?: string) => {
    const request = ++navigationRequest.current;
    setTarget(null);

    try {
      const result = await desktop.navigate(next);
      if (!result.ok) return;

      acceptSnapshot(result.value);

      if (request === navigationRequest.current && focusTarget) setTarget({ id: focusTarget, request, revision: result.value.revision, page: result.value.page, category: result.value.settingsCategory });
    } catch {
      reportClientFailure();
    }
  }, [acceptSnapshot]);

  useShortcuts(snapshot?.shortcuts, navigate);

  const commitSetting = useCallback(async (operation: () => ReturnType<typeof desktop.changeShortcut>) => {
    if (busyRef.current || busy) return false;

    busyRef.current = true;
    setBusy(true);

    try {
      const result = await operation();
      if (result.ok) acceptSnapshot(result.value);
      return result.ok;
    } catch {
      reportClientFailure();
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
    } catch {
      reportClientFailure();
      return false;
    }
  }, [acceptSnapshot]);
  const changeSearch = useCallback((change: SearchChange) => commitSetting(() => desktop.changeSearch(change)), [commitSetting]);
  const changeShortcut = useCallback((change: ShortcutChange) => commitSetting(() => desktop.changeShortcut(change)), [commitSetting]);
  const changeGlobalShortcut = useCallback((change: GlobalShortcutChange) => commitSetting(() => desktop.changeGlobalShortcut(change)), [commitSetting]);

  const exit = useCallback(async (restart: boolean) => {
    if (busyRef.current) return;

    busyRef.current = true;
    setBusy(true);

    try {
      await (restart ? desktop.restart() : desktop.quit());
    } catch {
      reportClientFailure();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const quit = useCallback(() => void exit(false), [exit]);
  const restart = useCallback(() => void exit(true), [exit]);
  const toggleOutline = useCallback(() => setDebugOutline((value) => !value), []);
  const toggleGrid = useCallback(() => setDebugGrid((value) => !value), []);
  const clearLogs = logView.clear;
  const logRevision = snapshot?.logRevision;
  const clear = useCallback(() => {
    if (logRevision !== undefined) clearLogs(logRevision);
  }, [logRevision, clearLogs]);

  const exportLogs = useCallback(async () => {
    try {
      await desktop.exportLogs();
    } catch {
      reportClientFailure();
    }
  }, []);

  if (!snapshot) return (<main className="initial-loading">
    <section className="settings-section">
      <p role="status">{text(state.error ?? { id: "ui.loading" })}</p>
      {state.error && (<button className="quiet-button" type="button" onClick={state.retry}>{text({ id: "ui.retry" })}</button>)}
    </section>
  </main>);

  const sidebar = (<Sidebar changeSearchHistory={changeSearchHistory} language={language} jobRevision={snapshot.jobRevision} search={snapshot.search} logo={icon.selection === "custom" ? iconPreview?.url ?? LOGO_URL : LOGO_URL} animation={icon.selection === "custom" ? iconPreview?.animation ?? null : null} product={snapshot.product} preferences={appearance.sidebar} page={page} category={snapshot.settingsCategory} unread={snapshot.unread} text={text} navigate={navigate} quit={quit} quitting={busy} />);

  return (<PresentationContext.Provider value={presentationContext}>
    <MotionContext.Provider value={motionContext}>
      <div className="titlebar-drag-region" aria-hidden="true" />
      <div className="app-shell" data-context-help={appearance.presentation.contextHelp} data-tooltips={appearance.presentation.tooltips} data-tooltip-delay={appearance.presentation.tooltipDelay} data-sidebar-placement={appearance.sidebar.placement} data-sidebar-mode={appearance.sidebar.mode} data-sidebar-auto={String(appearance.sidebar.autoCollapse)}>
        {appearance.sidebar.placement === "left" && sidebar}
        <header className="topbar">
          <div className="topbar-title-region"><h2>{text({ id: PAGES.find((item) => item.id === page)?.label ?? "ui.settings" })}</h2>{page === "settings" && (<SettingsCategorySelect category={snapshot.settingsCategory} text={text} select={(category) => void navigate({ page: "settings", category })} />)}</div>
          {page === LOG_PAGE ? (<LogToolbar view={logView} text={text} clear={clear} exportLogs={exportLogs} />) : (<span className="topbar-version" aria-label={`${text({ id: "ui.version" })} ${snapshot.version}`}>{text({
            id: "ui.version.short",
            params: { version: snapshot.version }
          })}</span>)}
        </header>

        <main className="workspace">
          {page === LOG_PAGE ? (<Logs logs={snapshot.logs} logRevision={snapshot.logRevision} language={language} view={logView} text={text} />) : page === "jobs" ? (<JobsPage searchTarget={focusReady && target?.page === "jobs" ? jobSearchId(target.id) : null} searchRequest={focusReady ? target?.request ?? null : null} searchHandled={searchHandled} revision={snapshot.jobRevision} language={appearance.language} text={text} />) : (<Settings changeSearchHistory={changeSearchHistory} search={snapshot.search} changeSearch={changeSearch} globalShortcut={snapshot.globalShortcut} changeGlobalShortcut={changeGlobalShortcut} shortcuts={snapshot.shortcuts} changeShortcut={changeShortcut} updates={snapshot.updates} localFonts={localFonts} storage={storage} maintenance={maintenance} category={snapshot.settingsCategory} appearance={appearance} previewTheme={setThemePreview} backgroundPreview={loadedBackground} changeSplashImage={changeSplashImage} changeBackground={changeBackground} changePreset={changePreset} transferTheme={transferTheme} themeDefaults={themeDefaults} desktopSettings={snapshot.desktopSettings} displays={snapshot.displays} changeDesktop={changeDesktop} icon={icon} iconPreview={iconPreview} changeIcon={changeIcon} text={text} change={change} busy={busy} restart={restart} debugOutline={debugOutline} debugGrid={debugGrid} toggleOutline={toggleOutline} toggleGrid={toggleGrid} />)}
        </main>
        {appearance.presentation.statusBar && <StatusBar revision={snapshot.jobRevision} text={text} />}
        {appearance.sidebar.placement === "right" && sidebar}
      </div>
      {debugGrid && (<LayoutGridOverlay applied={() => {
        appliedDebugGrid.current = true;
      }} failed={() => setDebugGrid(false)} />)}
      {!confirmation && snapshot.updates.notes && <ReleaseNotesDialog key={snapshot.updates.notes.version} notes={snapshot.updates.notes} text={text} acknowledge={() => {
        const version = snapshot.updates.notes?.version;
        if (version) void desktop.acknowledgeReleaseNotes(version).catch(reportClientFailure);
      }} />}
      {confirmation && <ConfirmationDialog key={confirmation.id} request={confirmation} respond={(accepted) => {
        if (confirmationRef.current !== confirmation.id) return;

        confirmationRef.current = null;
        setConfirmation(null);
        void desktop.respondToConfirmation({ id: confirmation.id, accepted }).catch(reportClientFailure);
      }} />}
    </MotionContext.Provider>
  </PresentationContext.Provider>);
}
