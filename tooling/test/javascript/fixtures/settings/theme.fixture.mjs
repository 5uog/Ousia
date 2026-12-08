/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { root, load } from "./runtime.fixture.mjs";
import { ICON_CROP, GIF_STRUCTURE } from "./appearance.fixture.mjs";

const { gainTone } = load(join(root, "src/ui/client/calculation/gain-tone.js"));

const { THEME_COLOR_ROLES, isThemeColors, themeContrast } = load(join(root, "src/config/settings/theme/theme-colors.js"));

const { DEFAULT_CUSTOM_THEME, isCustomTheme, sameCustomTheme } = load(join(root, "src/config/settings/theme/custom-theme.js"));

const { DEFAULT_THEME_SCHEDULE, isThemeSchedule, scheduledTheme } = load(join(root, "src/config/settings/theme/theme-schedule.js"));

const { resolveTheme } = load(join(root, "src/config/settings/theme/theme.js"));

const { THEME_VISUALS, THEME_VISUAL_KEYS, isThemeVisuals, isThemeVisualValue } = load(join(root, "src/config/settings/theme/theme-visuals.js"));

const { activeThemeColors, effectiveThemeVisuals, effectiveThemeBackground, sameAppearanceProjection } = load(join(root, "src/config/settings/theme/theme.js"));

const { BACKGROUND_MODES, decodeBackgroundAsset, encodeBackgroundGif, themeImageDimensions } = load(join(root, "src/config/settings/theme/theme-background.js"));

const { themeDefinition, isThemePresetLibrary } = load(join(root, "src/config/settings/theme/theme-presets.js"));

const { THEME_TRANSFER, isThemeTransfer, themeTransferImage } = load(join(root, "src/config/settings/theme/theme-transfer.js"));

function observeTheme(snapshot) {
  return { revision: snapshot.projectionRevision, language: snapshot.appearance.language, theme: snapshot.resolvedTheme, colors: activeThemeColors(snapshot.appearance, snapshot.resolvedTheme), visuals: effectiveThemeVisuals(snapshot.appearance), backgroundImage: effectiveThemeBackground(snapshot.appearance), backgroundMode: snapshot.appearance.backgroundMode, highContrast: snapshot.appearance.highContrast };
}

function updateTheme(application, value) {
  const snapshot = application.snapshot();
  return application.setAppearance({
    expectedRevision: snapshot.appearanceRevision,
    value: { ...snapshot.appearance, ...value }
  });
}

const backgroundGifFixture = "R0lGODlhIAAYAIEAANwUHgAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAMgAAACwAAAAAIAAYAAAILwABCBxIsKDBgwgTKlzIsKHDhxAjSpxIsaLFixgzatzIsaPHjyBDihxJsqTJjQEBACH5BAEyAAEALAAAAAAgABgAgRTSKAAAAAAAAAAAAAgvAAEIHEiwoMGDCBMqXMiwocOHECNKnEixosWLGDNq3Mixo8ePIEOKHEmypMmNAQEAOw==";

const singleFrameGifFixture = "R0lGODdhIAAYAIEAANwUHgAAAAAAAAAAACwAAAAAIAAYAEAILwABCBxIsKDBgwgTKlzIsKHDhxAjSpxIsaLFixgzatzIsaPHjyBDihxJsqTJjQEBADs=";

function backgroundGifBytes(fixture = backgroundGifFixture) {
  return Uint8Array.from(Buffer.from(fixture, "base64")).buffer;
}

function largeBackgroundGif() {
  const original = new Uint8Array(backgroundGifBytes());
  const commentExtensionLabel = 0xfe;
  const subBlockPayload = 255;
  const subBlockLength = subBlockPayload + 1;
  const blockCount = Math.ceil(ICON_CROP.maxSourceBytes / subBlockLength);
  const blocks = new Uint8Array(blockCount * subBlockLength);
  for (let offset = 0; offset < blocks.length; offset += subBlockLength) blocks[offset] = subBlockPayload;

  const extensionHeader = Uint8Array.of(GIF_STRUCTURE.marker.extension, commentExtensionLabel);
  const extensionEnd = Uint8Array.of(0, GIF_STRUCTURE.marker.trailer);
  return Uint8Array.from(Buffer.concat([original.subarray(0, -1), extensionHeader, blocks, extensionEnd])).buffer;
}

export { singleFrameGifFixture, backgroundGifBytes, largeBackgroundGif, decodeBackgroundAsset, encodeBackgroundGif, themeDefinition, THEME_TRANSFER, isThemeTransfer, themeTransferImage, updateTheme, DEFAULT_CUSTOM_THEME, isCustomTheme, sameCustomTheme, DEFAULT_THEME_SCHEDULE, isThemeSchedule, scheduledTheme, resolveTheme, gainTone, THEME_COLOR_ROLES, isThemeColors, themeContrast, THEME_VISUALS, THEME_VISUAL_KEYS, isThemeVisuals, isThemeVisualValue, sameAppearanceProjection, observeTheme, activeThemeColors, BACKGROUND_MODES, themeImageDimensions, isThemePresetLibrary };
