/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../messages/cli-language.mjs";

import { BUILD_PATHS } from "../../../build/config/paths.mjs";
import { requirePath } from "../../../../repository/filesystem/paths.mjs";
import { runCargo } from "../../../../repository/execution/cargo.mjs";
import messages from "../../../../messages/catalog.cjs";

const language = process.argv[2];

if (language === "rust") {
  runCargo(["clippy", "--locked", "--workspace", "--all-targets", "--manifest-path", requirePath(BUILD_PATHS.native), "--", "-D", "warnings"]);
} else throw new RangeError(messages.errorText("tooling.invalid", language));
