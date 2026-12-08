/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CAPTURE } from "../config/contract.mjs";
import { diagnostic, writeJson } from "./files.mjs";

/** @param {Electron.App} app @param {string} results */
export function observeStartup(app, results) {
  const staging = JSON.parse(readFileSync(join(results, CAPTURE.startupDiagnostics), "utf8"));
  const events = [];
  const disposers = [];
  const paths = { application: app.getAppPath(), appData: app.getPath("appData"), userData: app.getPath("userData"), sessionData: app.getPath("sessionData") };
  const persist = (state) => writeJson(results, CAPTURE.startupDiagnostics, { ...staging, state, browserPid: process.pid, paths, events });
  const add = (kind, detail) => {
    events.push({ kind, timeNs: process.hrtime.bigint().toString(), detail });
    persist("starting");
  };
  /** @param {Electron.Event} _event @param {Electron.WebContents} contents */
  const created = (_event, contents) => {
    const id = contents.id;
    const loaded = () => add("did-finish-load", { id, url: contents.getURL() });
    const failed = (_event, code, description, url, mainFrame) => add("did-fail-load", { id, code, description, url, mainFrame });
    const preload = (_event, path, error) => add("preload-error", { id, path, error: diagnostic(error) });
    const gone = (_event, detail) => add("render-process-gone", { id, detail });
    contents.on("did-finish-load", loaded);
    contents.on("did-fail-load", failed);
    contents.on("preload-error", preload);
    contents.on("render-process-gone", gone);
    disposers.push(() => {
      if (contents.isDestroyed()) return;
      contents.removeListener("did-finish-load", loaded);
      contents.removeListener("did-fail-load", failed);
      contents.removeListener("preload-error", preload);
      contents.removeListener("render-process-gone", gone);
    });
  };
  const childGone = (_event, detail) => add("child-process-gone", detail);
  app.on("web-contents-created", created);
  app.on("child-process-gone", childGone);
  persist("starting");

  return (state) => {
    app.removeListener("web-contents-created", created);
    app.removeListener("child-process-gone", childGone);
    for (const dispose of disposers) dispose();
    persist(state);
  };
}
