/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DIAGNOSTIC_LIMIT } from "../../event-stream/logging";

import { ICON_CLIENT_FAILURE_LOGS } from "../data/client-failure-labels";

import { isSoundChange, isSoundFailure } from "../../settings/notifications/sound";
import { isBadgeChange } from "../../settings/notifications/badge";
import { isNotificationChange } from "../../settings/notifications/desktop";
import { isRegionalChange } from "../../settings/regional/preferences";
import { isSearchChange, isSearchHistoryChange } from "../../settings/operation/search";
import { isGlobalShortcutChange } from "../../settings/operation/global-shortcut";
import { isShortcutChange } from "../../settings/operation/shortcuts";
import { isReleaseVersion } from "../../settings/updates/release";
import { isUpdatePreferenceChange } from "../../settings/updates/preferences";
import { isConfirmationResponse, isRendererConfirmationAction } from "../../app/desktop/dialog";
import { isSplashImageField } from "../../settings/splash/splash";
import { CONTRACT_VERSION } from "../../../constants/ipc";
import { isRendererOperation } from "./renderer-operation";
import type { Operation, Request } from "./contract";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import { isDesktopSettingChange } from "../../settings/desktop/desktop";
import { isThemeTransferCommand } from "../../settings/theme/theme-transfer";
import { isThemePresetCommand } from "../../settings/theme/theme-presets";
import { isThemeBackground, isThemeBackgroundChange } from "../../settings/theme/theme-background";
import { FONT_DISCOVERY_ERRORS, isInterfaceObservation } from "../../settings/interface/interface";
import { isAppearanceProjection } from "../../settings/theme/theme";
import { isAppearance } from "../../settings/appearance/appearance";
import { isBinaryReference, isBinaryUpload } from "../../settings/image/schemas/binary-transfer";
import { DEFAULT_ICON } from "../../settings/image/application-icon";
import { isAnimationDescriptor, isIconChoice, isPngDataUrl } from "../../settings/image/icon-validation";
import { isJobId } from "../../jobs/schemas/validation";
import { isCalculationInput } from "../../runtime/schemas/validation";
import { isNavigationState } from "../../ui/navigation/navigation-pages";
import { isNavigationIntent } from "../../ui/navigation/navigation";

function isClientFailureId(value: unknown): boolean {
  return value === null || (typeof value === "string" && Object.hasOwn(ICON_CLIENT_FAILURE_LOGS, value));
}

function isClientFailure(value: unknown): boolean {
  return isClientFailureId(value) || (exactRecord(value, ["error", "detail"]) && isClientFailureId(value.error) && typeof value.detail === "string" && value.detail.length <= DIAGNOSTIC_LIMIT);
}

function isIconRead(input: unknown): boolean {
  return exactRecord(input, ["revision", "offset"]) && isNonnegativeInteger(input.revision) && input.revision > DEFAULT_ICON.customRevision && isNonnegativeInteger(input.offset);
}

function isIconCommand(input: unknown): boolean {
  if (exactRecord(input, ["action", "selection"]) && input.action === "select") return isIconChoice(input.selection);
  if (!exactRecord(input, ["action", "pngDataUrl", "animation"]) || input.action !== "save" || !isPngDataUrl(input.pngDataUrl)) return false;

  const animation = input.animation;
  if (animation === null) return true;
  if (!exactRecord(animation, ["transferId", "byteLength", "name", "frame", "crop", "playSidebar"])) return false;

  const { transferId, ...descriptor } = animation;
  return isNonnegativeInteger(transferId) && isAnimationDescriptor(descriptor);
}

export function isRequest<K extends Operation>(operation: K, value: unknown): value is Request<K> {
  if (!exactRecord(value, ["version", "input"]) || value.version !== CONTRACT_VERSION) return false;

  switch (operation) {
    case "globalShortcutChange": return isGlobalShortcutChange(value.input);
    case "badgeChange": return isBadgeChange(value.input);
    case "notificationChange": return isNotificationChange(value.input);
    case "soundChange": return isSoundChange(value.input);
    case "soundFailure": return isSoundFailure(value.input);
    case "regionalChange": return isRegionalChange(value.input);
    case "regionalObserved": return isNonnegativeInteger(value.input);
    case "searchChange": return isSearchChange(value.input);
    case "searchHistory": return isSearchHistoryChange(value.input);
    case "searchObserved": return isNonnegativeInteger(value.input);
    case "shortcutChange": return isShortcutChange(value.input);
    case "shortcutObserved": return isNonnegativeInteger(value.input);
    case "updateAcknowledgeNotes": return isReleaseVersion(value.input);
    case "updatePreferences": return isUpdatePreferenceChange(value.input);
    case "confirmationAction": return isRendererConfirmationAction(value.input);
    case "confirmationResponse": return isConfirmationResponse(value.input);
    case "ready": return isNavigationState(value.input);
    case "reportRendererOperation": return isRendererOperation(value.input);
    case "reportClientFailure": return isClientFailure(value.input);
    case "desktopSetting": return isDesktopSettingChange(value.input);
    case "titleBarObserved": return typeof value.input === "boolean";
    case "themeImport":
    case "themeExport": return isThemeTransferCommand(value.input);
    case "themePreset": return isThemePresetCommand(value.input);
    case "splashImageSave": return exactRecord(value.input, ["expectedRevision", "data", "field"]) && isSplashImageField(value.input.field) && isNonnegativeInteger(value.input.expectedRevision) && (value.input.data === null || isBinaryReference(value.input.data));
    case "splashImageRead": return isSplashImageField(value.input);
    case "splashImageChunk": return exactRecord(value.input, ["id", "offset", "field"]) && isSplashImageField(value.input.field) && value.input.id !== null && isThemeBackground(value.input.id) && isNonnegativeInteger(value.input.offset);
    case "themeBackgroundSave": return isThemeBackgroundChange(value.input);
    case "fontDiscoveryFailed": return FONT_DISCOVERY_ERRORS.some((error) => error === value.input);
    case "interfaceApplied": return isInterfaceObservation(value.input);
    case "appearanceApplied": return isAppearanceProjection(value.input);
    case "appearance": return exactRecord(value.input, ["expectedRevision", "value"]) && isNonnegativeInteger(value.input.expectedRevision) && isAppearance(value.input.value);
    case "applicationIcon": return isIconCommand(value.input);
    case "splashImageUpload": return isBinaryUpload(value.input, isSplashImageField);
    case "themeBackgroundUpload": return isBinaryUpload(value.input, (target) => target === "themeBackground");
    case "iconUpload": return isBinaryUpload(value.input, (target) => target === "icon");
    case "themeBackgroundChunk": return exactRecord(value.input, ["id", "offset"]) && value.input.id !== null && isThemeBackground(value.input.id) && isNonnegativeInteger(value.input.offset);
    case "iconRead": return isIconRead(value.input);
    case "jobSubmit": return isCalculationInput(value.input);
    case "jobRemove":
    case "jobResult": return isJobId(value.input);
    case "navigate": return isNavigationIntent(value.input);
    default: return value.input === null;
  }
}
