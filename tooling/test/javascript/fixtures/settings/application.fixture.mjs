/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { compileFunction } from "node:vm";
import { root } from "./runtime.fixture.mjs";
import { DEFAULT_ICON } from "./appearance.fixture.mjs";

const composition = join(root, "src/app/startup/composition.js");

const compositionRequire = createRequire(composition);

const exports = {};

const iconFixture = {
  createApplicationIcons: () => {
    let state = { ...DEFAULT_ICON };
    let preview = null;
    return {
      snapshot: () => state,
      preview: () => preview,
      image: () => null,
      change(command) {
        if (command.action === "select") {
          if (command.selection === state.selection) return false;

          state = { ...state, selection: command.selection };
        } else {
          const customRevision = state.customRevision + 1;
          state = { selection: "custom", customRevision };
          preview = { animation: command.animation };
        }

        return true;
      }
    };
  }
};

compileFunction(readFileSync(composition, "utf8"), ["exports", "require"])(exports, (name) => name === "../icons/state" ? iconFixture : compositionRequire(name));

const { createApplication, createSettingApplication } = /** @type {typeof import("../../../../../src/app/startup/composition.js")} */ (exports);

const fixtureVersion = "9.8.7";

export { createApplication, fixtureVersion, createSettingApplication };
