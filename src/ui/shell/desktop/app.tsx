/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SOUND_PLAYBACK_MODE, DEFAULT_SOUND } from "../../../config/settings/notifications/sound";
import { createSoundPlayer } from "../../client/notifications/sound";
import { DEFAULT_REGIONAL, regionalValues } from "../../../config/settings/regional/preferences";
import { RegionalContext } from "../../client/regional/context";
import { jobSearchId } from "../../../config/ui/navigation/search-history";
import { useShortcuts } from "../../client/interaction/shortcut-subscription";
import { RENDERER_OPERATION } from "../../../config/ipc/operations/renderer-operation";
import { useCallback, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { DEFAULT_ICON } from "../../../config/settings/image/application-icon";
import { LOGO_URL } from "../../../config/ui/assets";
import { useApplicationIconPreview } from "../../client/icons/preview";
import { DEFAULT_APPEARANCE } from "../../../config/settings/appearance/defaults";
import { observeShell } from "../../client/layout/shell-observer";
import { observeWorkspaceScroll } from "../../client/layout/workspace-scroll";
import { observeSettingsAnchor } from "../../client/navigation/settings/anchor-observer";
import type { SettingsCategory } from "../../../config/ui/navigation/settings-categories";
import { observeTitleBar } from "../../client/layout/title-bar-observer";
import { observeFieldFocus } from "../../client/interaction/field-focus";
import { motionSuppressed } from "../../../config/settings/interface/presentation";
import { readReducedMotion, subscribeReducedMotion } from "../../client/motion/system-preference";
import { useAppearanceProjection } from "../../client/appearance/projection-controller";
import { useWindowActivity } from "../../client/motion/window-activity";
import { MotionContext, PresentationContext } from "../../client/interface/projection-context";
import { PRESENTATION_PROJECTION } from "../../../config/ui/layout/projection";
import { Footer } from "../../components/navigation/footer";
import { DEFAULT_PAGE, LOG_PAGE, UI_TARGETS, settingsCategoryTarget } from "../../../config/ui/navigation/navigation";
import type { Snapshot } from "../../../config/ipc/schemas/contract";
import type { NavigationIntent } from "../../../config/ui/navigation/navigation";
import { translate } from "../../../config/shared/messages/catalog";
import type { Message } from "../../../config/shared/messages/types";
import { useDesktopActions } from "../../client/settings/operations";
import { useDesktop } from "../../client/state/desktop-state";
import { desktop, reportClientFailure, reportRendererOperation, reportSoundFailure } from "../../client/state/transport";
import { useLogView } from "../../client/logs/view";
import { PageSearch, PageSearchTrigger } from "../../components/navigation/page-search";
import { PAGE_FIND_SHORTCUT } from "../../../config/settings/operation/shortcut-keys";
import { shortcutFromEvent } from "../../../config/settings/operation/shortcut-key";
import { SHORTCUT_INTERACTION } from "../../../config/ui/interaction/shortcuts";
import { Sidebar } from "../../components/navigation/navigation";
import { ReleaseNotesDialog } from "../../components/overlays/release-notes";
import { ConfirmationDialog } from "../../components/overlays/confirmation";
import type { Language } from "../../../config/settings/appearance/appearance";
import type { ConfirmationRequest } from "../../../config/app/desktop/dialog";
import { LayoutGridOverlay } from "../../components/overlays/layout-grid-overlay";
import { JobsPage } from "../../pages/jobs";
import { Settings } from "../../pages/settings";
import { Logs } from "../../pages/logs";
import { LogToolbar } from "../../components/logs/toolbar";

export function App() {
  const state = useDesktop();
  const { snapshot } = state;
  const [confirmation, setConfirmation] = useState<ConfirmationRequest | null>(null);
  const confirmationRef = useRef<number | null>(null);

  const player = useMemo(() => createSoundPlayer(reportSoundFailure, SOUND_PLAYBACK_MODE.event), []);
  const sound = snapshot?.sound.value ?? DEFAULT_SOUND;

  useLayoutEffect(() => {
    const unsubscribe = desktop.subscribeSound(player.play);

    return () => {
      unsubscribe();
      player.stop();
    };
  }, [player]);

  useLayoutEffect(() => player.setPreferences(sound), [player, sound]);

  useLayoutEffect(() => desktop.subscribeConfirmation((request) => {
    confirmationRef.current = request.id;
    setConfirmation(request);
  }), []);

  const respond = useCallback((id: number, accepted: boolean | null, language?: Language) => {
    if (confirmationRef.current !== id) return;

    confirmationRef.current = null;
    setConfirmation(null);
    void desktop.respondToConfirmation({ id, accepted, ...(language === undefined ? {} : { language }) }).catch(reportClientFailure);
  }, []);

  if (!snapshot) {
    const text = (message: Message) => translate(DEFAULT_APPEARANCE.language, message);
    return (<main className="initial-loading">
      <section className="settings-section">
        <p role="status">{text(state.error ?? { id: "ui.loading" })}</p>
        {state.error && <button className="quiet-button" type="button" onClick={state.retry}>{text({ id: "ui.retry" })}</button>}
      </section>
    </main>);
  }

  if (snapshot.licenceRequired) return <LicencePresentation snapshot={snapshot} confirmation={confirmation} respond={respond} />;

  return <DesktopApp state={state} confirmation={confirmation} respond={respond} />;
}

type ConfirmationProps = {
  confirmation: ConfirmationRequest | null;
  respond: (id: number, accepted: boolean | null, language?: Language) => void
};

function LicencePresentation({ snapshot, confirmation, respond }: ConfirmationProps & {
  snapshot: Snapshot
}) {
  const active = useWindowActivity();
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, readReducedMotion);
  useAppearanceProjection(snapshot, snapshot.appearance, snapshot.page, active, reducedMotion);

  useLayoutEffect(() => {
    void desktop.ready({ page: snapshot.page, category: snapshot.settingsCategory }).catch(reportClientFailure);
  }, [snapshot.page, snapshot.settingsCategory]);

  return (<main className="initial-loading">
    {confirmation && <ConfirmationDialog key={confirmation.id} request={confirmation} respond={(accepted, language) => respond(confirmation.id, accepted, language)} />}
  </main>);
}

function DesktopApp({ state, confirmation, respond }: ConfirmationProps & {
  state: ReturnType<typeof useDesktop>
}) {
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
  const pendingNavigation = useRef<number | null>(null);
  const displayedPage = useRef<Snapshot["page"] | undefined>(undefined);
  const [visibleCategory, setVisibleCategory] = useState<SettingsCategory | null>(null);
  const reportedCategory = useRef<SettingsCategory | null>(null);

  const appearance = snapshot?.appearance ?? DEFAULT_APPEARANCE;
  const icon = snapshot?.applicationIcon ?? DEFAULT_ICON;
  const acceptSnapshot = state.accept;
  const { storage, maintenance, busy, change, changeSplashImage, changeBackground, changePreset, transferTheme, changeDesktop, changeIcon, changeBadge, changeNotifications, changeSound, changeRegional, changeSearchHistory, changeSearch, changeShortcut, changeGlobalShortcut, quit, restart } = useDesktopActions(snapshot, appearance, icon, acceptSnapshot);

  const [debugOutline, setDebugOutline] = useState(false);
  const [debugGrid, setDebugGrid] = useState(false);
  const previousDebugOutline = useRef(false);
  const appliedDebugGrid = useRef(false);

  const logView = useLogView();
  const [pageSearchOpen, setPageSearchOpen] = useState(false);
  const active = useWindowActivity();
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, readReducedMotion);
  const ambientMotionAllowed = !motionSuppressed(appearance.presentation, active, reducedMotion);
  const motionEnabled = appearance.presentation.uiAnimations && ambientMotionAllowed;

  const iconPreview = useApplicationIconPreview(icon.customRevision);
  const page = snapshot?.page ?? DEFAULT_PAGE;

  useLayoutEffect(() => observeFieldFocus(document.documentElement), []);

  const { localFonts, themeDefaults, setThemePreview, loadedBackground } = useAppearanceProjection(snapshot, appearance, page, active, reducedMotion);
  const language = appearance.language;
  const presenceLabel = snapshot?.presenceLabel;
  const text = useCallback((message: Message) => translate(language, message.id === "ui.show_taskbar" && presenceLabel ? { id: presenceLabel } : message), [language, presenceLabel]);
  const { contextHelp, tooltips, tooltipDelay } = appearance.presentation;
  const presentationContext = useMemo(() => ({ contextHelp, tooltips, tooltipDelay }), [contextHelp, tooltips, tooltipDelay]);
  const motionContext = useMemo(() => ({ motionEnabled, ambientMotionAllowed }), [motionEnabled, ambientMotionAllowed]);

  useLayoutEffect(() => {
    if (!ready) return;

    return observeShell(document.documentElement);
  }, [ready]);

  useLayoutEffect(() => {
    if (!ready) return;

    return observeWorkspaceScroll(document.documentElement);
  }, [ready, page]);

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
    if (!ready || displayedPage.current === page) return;

    displayedPage.current = page;
    if (page !== "settings" || settingsCategory === undefined || pendingNavigation.current !== null || target !== null) return;

    document.getElementById(settingsCategoryTarget(settingsCategory))?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [ready, page, settingsCategory, target]);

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
        element.focus({ preventScroll: true });
        element.scrollIntoView({ block: target.id === settingsCategoryTarget(target.category) ? "start" : "center", behavior: motionEnabled ? "smooth" : "instant" });
      }

      setTarget(null);
    }

    if (motionEnabled && animations.length) void Promise.allSettled(animations.map((animation) => animation.finished)).then(focus);
    else focus();

    return () => {
      active = false;
    };
  }, [focusReady, page, settingsCategory, target, motionEnabled]);

  useLayoutEffect(() => {
    if (!ready || page !== "settings") {
      setVisibleCategory(null);
      reportedCategory.current = null;
      return;
    }

    return observeSettingsAnchor(document.documentElement, setVisibleCategory);
  }, [ready, page]);

  useLayoutEffect(() => {
    if (page !== "settings" || visibleCategory === null || pendingNavigation.current !== null || target !== null) return;
    if (visibleCategory === settingsCategory) {
      reportedCategory.current = null;
      return;
    }
    if (visibleCategory === reportedCategory.current) return;

    let active = true;
    reportedCategory.current = visibleCategory;
    void desktop.navigate({ page: "settings", category: visibleCategory, observed: true }).then((result) => {
      if (!active) return;
      if (result.ok) acceptSnapshot(result.value);
      else reportedCategory.current = null;
    }).catch((error) => {
      if (!active) return;
      reportedCategory.current = null;
      reportClientFailure(error);
    });
    return () => {
      active = false;
      if (reportedCategory.current === visibleCategory) reportedCategory.current = null;
    };
  }, [page, visibleCategory, settingsCategory, target, acceptSnapshot]);

  const regionalRevision = snapshot?.regional.revision;
  const regionalRecords = snapshot?.regional.records;
  const regionalDisplay = useMemo(() => regionalRecords ? regionalValues(regionalRecords) : DEFAULT_REGIONAL, [regionalRecords]);
  const effectiveRegionalRevision = snapshot?.regional.effectiveRevision;

  useLayoutEffect(() => {
    if (regionalRevision === undefined || regionalRevision === effectiveRegionalRevision) return;

    void desktop.observeRegional(regionalRevision).then((result) => {
      if (result.ok) acceptSnapshot(result.value);
    }).catch(reportClientFailure);
  }, [regionalRevision, effectiveRegionalRevision, acceptSnapshot]);

  const searchRevision = snapshot?.search.preferencesRevision;
  const effectiveSearchRevision = snapshot?.search.effectiveRevision;

  useLayoutEffect(() => {
    if (searchRevision === undefined || searchRevision === effectiveSearchRevision) return;

    void desktop.observeSearch(searchRevision).then((result) => {
      if (result.ok) acceptSnapshot(result.value);
    }).catch(reportClientFailure);
  }, [searchRevision, effectiveSearchRevision, acceptSnapshot]);

  const navigate = useCallback(async (next: NavigationIntent, focusTarget?: string) => {
    const request = ++navigationRequest.current;
    pendingNavigation.current = request;
    reportedCategory.current = null;
    setTarget(null);

    try {
      const result = await desktop.navigate(next);
      if (!result.ok || request !== navigationRequest.current) return;

      const destination = result.value.page === "settings" && (focusTarget === undefined || focusTarget === UI_TARGETS.settings) ? settingsCategoryTarget(result.value.settingsCategory) : focusTarget;
      if (destination) setTarget({ id: destination, request, revision: result.value.revision, page: result.value.page, category: result.value.settingsCategory });
      acceptSnapshot(result.value);
    } catch (error) {
      if (request === navigationRequest.current) reportClientFailure(error);
    } finally {
      if (pendingNavigation.current === request) pendingNavigation.current = null;
    }
  }, [acceptSnapshot]);

  const setLogQuery = logView.setQuery;
  const closePageSearch = useCallback(() => {
    setPageSearchOpen(false);
    setLogQuery("");
  }, [setLogQuery]);

  const dismissPageSearch = useCallback(() => {
    closePageSearch();
    document.getElementById(UI_TARGETS.pageSearchTrigger)?.focus();
  }, [closePageSearch]);

  const openPageSearch = useCallback(() => {
    setPageSearchOpen(true);
    document.getElementById(UI_TARGETS.pageSearch)?.focus();
  }, []);

  useLayoutEffect(() => {
    closePageSearch();
  }, [page, closePageSearch]);

  useLayoutEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || document.querySelector(SHORTCUT_INTERACTION.modalSelector)) return;

      if (shortcutFromEvent(event) === PAGE_FIND_SHORTCUT) {
        event.preventDefault();
        event.stopPropagation();
        openPageSearch();
      }
    }

    window.addEventListener(SHORTCUT_INTERACTION.event, keydown);
    return () => window.removeEventListener(SHORTCUT_INTERACTION.event, keydown);
  }, [openPageSearch]);

  useShortcuts(snapshot?.shortcuts, navigate);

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
    } catch (error) {
      reportClientFailure(error);
    }
  }, []);

  if (!snapshot) return null;

  const selectedCategory = page === "settings" ? visibleCategory ?? snapshot.settingsCategory : snapshot.settingsCategory;
  const sidebar = (<Sidebar changeSearchHistory={changeSearchHistory} language={language} jobRevision={snapshot.jobRevision} search={snapshot.search} product={snapshot.product} logo={icon.selection === "custom" ? iconPreview?.url ?? LOGO_URL : LOGO_URL} animation={icon.selection === "custom" ? iconPreview?.animation ?? null : null} preferences={appearance.sidebar} page={page} category={selectedCategory} unread={snapshot.unread} text={text} navigate={navigate} quit={quit} quitting={busy} />);

  return (<PresentationContext.Provider value={presentationContext}>
    <RegionalContext.Provider value={regionalDisplay}>
      <MotionContext.Provider value={motionContext}>
        <div className="titlebar-drag-region" aria-hidden="true" />
        <div className="app-shell" data-context-help={appearance.presentation.contextHelp} data-tooltips={appearance.presentation.tooltips} data-tooltip-delay={appearance.presentation.tooltipDelay} data-sidebar-placement={appearance.sidebar.placement} data-sidebar-mode={appearance.sidebar.mode} data-sidebar-auto={String(appearance.sidebar.autoCollapse)}>
          {appearance.sidebar.placement === "left" && sidebar}
          <main className="workspace">
            {page === LOG_PAGE ? (<Logs logs={snapshot.logs} logRevision={snapshot.logRevision} language={language} view={logView} text={text} />) : page === "jobs" ? (<JobsPage searchTarget={focusReady && target?.page === "jobs" ? jobSearchId(target.id) : null} searchRequest={focusReady ? target?.request ?? null : null} searchHandled={searchHandled} revision={snapshot.jobRevision} language={appearance.language} text={text} />) : (<Settings version={snapshot.version} navigateCategory={(category) => void navigate({ page: "settings", category })} badge={snapshot.badge} changeBadge={changeBadge} notifications={snapshot.notifications} changeNotifications={changeNotifications} sound={snapshot.sound} changeSound={changeSound} regional={snapshot.regional} changeRegional={changeRegional} changeSearchHistory={changeSearchHistory} search={snapshot.search} changeSearch={changeSearch} globalShortcut={snapshot.globalShortcut} changeGlobalShortcut={changeGlobalShortcut} shortcuts={snapshot.shortcuts} changeShortcut={changeShortcut} updates={snapshot.updates} localFonts={localFonts} storage={storage} maintenance={maintenance} category={selectedCategory} appearance={appearance} previewTheme={setThemePreview} backgroundPreview={loadedBackground} changeSplashImage={changeSplashImage} changeBackground={changeBackground} changePreset={changePreset} transferTheme={transferTheme} themeDefaults={themeDefaults} desktopSettings={snapshot.desktopSettings} displays={snapshot.displays} changeDesktop={changeDesktop} icon={icon} iconPreview={iconPreview} changeIcon={changeIcon} text={text} change={change} busy={busy} restart={restart} debugOutline={debugOutline} debugGrid={debugGrid} toggleOutline={toggleOutline} toggleGrid={toggleGrid} />)}
          </main>
          <div className="workspace-scrollbars" aria-hidden="true" tabIndex={-1} />
          {pageSearchOpen && <PageSearch key={page} page={page} language={language} jobRevision={snapshot.jobRevision} view={logView} text={text} navigate={navigate} close={dismissPageSearch} />}
          <Footer version={snapshot.version} text={text}>
            <PageSearchTrigger open={pageSearchOpen} text={text} activate={openPageSearch} />
            {page === LOG_PAGE && <LogToolbar view={logView} text={text} clear={clear} exportLogs={exportLogs} />}
          </Footer>
          {appearance.sidebar.placement === "right" && sidebar}
        </div>
        {debugGrid && (<LayoutGridOverlay applied={() => {
          appliedDebugGrid.current = true;
        }} failed={() => setDebugGrid(false)} />)}
        {!confirmation && snapshot.updates.notes && <ReleaseNotesDialog key={snapshot.updates.notes.version} notes={snapshot.updates.notes} text={text} acknowledge={() => {
          const version = snapshot.updates.notes?.version;
          if (version) void desktop.acknowledgeReleaseNotes(version).catch(reportClientFailure);
        }} />}
        {confirmation && <ConfirmationDialog key={confirmation.id} request={confirmation} respond={(accepted, language) => respond(confirmation.id, accepted, language)} />}
      </MotionContext.Provider>
    </RegionalContext.Provider>
  </PresentationContext.Provider>);
}
