/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { BUILD_PATHS, RENDERER_TARGET } from "./paths.mjs";
import { absolute } from "../../../shared/repository/filesystem/paths.mjs";
import { readJson } from "../../../shared/repository/metadata/manifest.mjs";

const files = readJson(BUILD_PATHS.desktopFiles);
const root = absolute(BUILD_PATHS.rendererInput);

/** @type {import("vite").InlineConfig} */
export const RENDERER_BUILD_CONFIG = {
  configFile: false,
  root,
  base: "./",
  publicDir: false,
  esbuild: { jsx: "automatic" },
  build: {
    outDir: absolute(BUILD_PATHS.appOutput),
    emptyOutDir: false,
    target: RENDERER_TARGET,
    modulePreload: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: [files.html, files.splash].map((file) => join(root, file)),
      output: {
        manualChunks: {
          react: ["react", "react-dom/client"],
          markdown: ["micromark"]
        }
      }
    }
  }
};
