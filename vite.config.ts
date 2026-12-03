/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { defineConfig } from "vite";
import { resolve } from "node:path";
import files from "./src/config/app/data/desktop-files.json";
import layout from "./tooling/build/config/data/renderer.json";

export default defineConfig({
  root: resolve(layout.directory, layout.input),
  base: "./",
  publicDir: false,
  esbuild: { jsx: "automatic" },
  build: {
    outDir: resolve(layout.directory, layout.output),
    emptyOutDir: false,
    target: layout.target,
    modulePreload: false,
    assetsInlineLimit: 0,
    rollupOptions: { input: [files.html, files.splash].map((file) => resolve(layout.directory, layout.input, file)) }
  }
});
