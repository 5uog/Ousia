/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { root, load } from "./runtime.fixture.mjs";

const { DEFAULT_APPEARANCE, restoreAppearance } = load(join(root, "src/config/settings/appearance/defaults.js"));
const { APPEARANCE_STORAGE } = load(join(root, "src/config/settings/appearance/appearance-definition.js"));
const { INITIAL_SETTING_REVISION } = load(join(root, "src/config/settings/definition.js"));

const { DEFAULT_ICON, ICON_CROP } = load(join(root, "src/config/settings/image/application-icon.js"));
const { GIF_MIME, GIF_STRUCTURE } = load(join(root, "src/constants/gif.js"));
const { IMAGE_TRANSFER_CHUNK_BYTES } = load(join(root, "src/config/settings/image/binary-transfer.js"));

const { LANGUAGES, SPLASH_DURATION } = load(join(root, "src/config/settings/appearance/appearance.js"));

export { LANGUAGES, DEFAULT_APPEARANCE, APPEARANCE_STORAGE, INITIAL_SETTING_REVISION, IMAGE_TRANSFER_CHUNK_BYTES, SPLASH_DURATION, ICON_CROP, restoreAppearance, GIF_MIME, GIF_STRUCTURE, DEFAULT_ICON };
