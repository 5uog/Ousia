/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../messages/src/catalog.cjs";
import { root, load } from "../fixtures/settings/runtime.fixture.mjs";
import { DEFAULT_APPEARANCE, LANGUAGES } from "../fixtures/settings/appearance.fixture.mjs";
import { translate, errorId } from "../fixtures/settings/diagnostics.fixture.mjs";

test(messages.logText("test.settings.exit-confirmation-cancel"), async () => {
  const { createExitConfirmation } = load(join(root, "src/app/lifecycle/exit-confirmation.js"));
  let enabled = false;
  let stopping = false;
  let accepted = false;
  let confirmations = 0;
  let exits = 0;
  const logs = [];
  const errors = [];
  const controller = createExitConfirmation({
    enabled: () => enabled,
    stopping: () => stopping,
    confirm: async () => {
      confirmations++;
      return accepted;
    },
    exit: () => exits++,
    log: (id) => logs.push(id),
    failure: (error) => errors.push(error)
  });

  await controller.request();
  assert.equal(exits, 1);
  assert.equal(confirmations, 0);
  enabled = true;

  await Promise.all([controller.request(), controller.request()]);
  assert.equal(confirmations, 1);
  assert.equal(exits, 1);

  accepted = true;
  await controller.request();
  assert.equal(exits, 2);
  stopping = true;
  await controller.request();
  assert.equal(confirmations, 2);
  assert.deepEqual(logs, ["log.app.quit.requested", "log.app.quit.cancelled", "log.app.quit.confirmed"]);
  assert.deepEqual(errors, []);
});

test(messages.logText("test.settings.exit-confirmation-stale"), async () => {
  const { createExitConfirmation } = load(join(root, "src/app/lifecycle/exit-confirmation.js"));
  let stopping = false;
  let rejectDialog = false;
  let exits = 0;
  const logs = [];
  const errors = [];
  const failure = new Error();
  const controller = createExitConfirmation({
    enabled: () => true,
    stopping: () => stopping,
    confirm: async () => {
      if (rejectDialog) throw failure;
      return true;
    },
    exit: () => exits++,
    log: (id) => logs.push(id),
    failure: (error) => errors.push(error)
  });

  const request = controller.request();
  stopping = true;
  await request;
  assert.equal(exits, 0);
  assert.deepEqual(logs, []);
  stopping = false;
  rejectDialog = true;
  await controller.request();
  assert.deepEqual(errors, [failure]);
  assert.equal(exits, 0);
});

test(messages.logText("test.settings.confirmation-dialog"), async () => {
  const { CONFIRMATION_ACTIONS, CONFIRMATION_STYLES, DEFAULT_CONFIRMATION_STYLE, CONFIRMATION_DIALOG } = load(join(root, "src/config/app/desktop/dialog.js"));
  const { confirmationContent, createConfirmationBroker, showNativeConfirmation } = load(join(root, "src/app/ipc/services/dialogs/confirmation.js"));
  let style = DEFAULT_CONFIRMATION_STYLE;
  const requests = [];
  const nativeRequests = [];
  const broker = createConfirmationBroker({
    style: () => style,
    native: async (content) => {
      nativeRequests.push(content);
      return true;
    },
    send: (request) => requests.push(request)
  });

  const flush = () => new Promise((resolve) => setImmediate(resolve));
  assert.equal(DEFAULT_CONFIRMATION_STYLE, "application");
  assert.deepEqual(CONFIRMATION_STYLES, ["application", "system"]);

  for (const action of Object.keys(CONFIRMATION_ACTIONS)) {
    for (const language of LANGUAGES) {
      const content = confirmationContent(language, action);
      const definition = CONFIRMATION_ACTIONS[action];
      assert.equal(content.message, translate(language, { id: definition.message }));
      assert.equal(content.accept, translate(language, { id: definition.accept }));
      assert.equal(content.cancel, translate(language, { id: action === "licence" ? "ui.licence.decline" : "ui.cancel" }));
      if ("detail" in definition) assert.equal(content.detail, translate(language, { id: definition.detail }));
    }
  }

  const content = confirmationContent(DEFAULT_APPEARANCE.language, "quit");
  const first = broker.request(content);
  const second = broker.request(content);
  await flush();
  assert.equal(requests.length, 1);
  const firstId = requests[0].id;
  assert.equal(broker.respond({ id: firstId + 1, accepted: true }), false);
  assert.equal(broker.respond({ id: firstId, accepted: false }), true);

  assert.equal(await first, false);
  await flush();
  assert.equal(requests.length, 2);
  const secondId = requests[1].id;
  assert.equal(broker.respond({ id: firstId, accepted: true }), false);
  assert.equal(broker.respond({ id: secondId, accepted: true }), true);
  assert.equal(await second, true);

  const failed = broker.request(content);
  await flush();
  assert.equal(broker.respond({ id: requests.at(-1).id, accepted: null }), true);
  await assert.rejects(failed, errorId("error.app.confirmation.unavailable"));

  const interrupted = broker.request(content);
  await flush();
  broker.invalidate();
  await assert.rejects(interrupted, errorId("error.app.confirmation.unavailable"));
  assert.equal(broker.respond({ id: requests.at(-1).id, accepted: true }), false);

  style = "system";
  const requestCount = requests.length;
  assert.equal(await broker.request(content), true);
  assert.deepEqual(nativeRequests, [content]);
  assert.equal(requests.length, requestCount);

  const observedOptions = [];
  const native = {
    showMessageBox: async (options) => {
      observedOptions.push(options);
      return { response: CONFIRMATION_DIALOG.cancel };
    }
  };
  assert.equal(await showNativeConfirmation(native, null, content), false);
  assert.equal(observedOptions.length, 1);
  const [options] = observedOptions;
  assert.ok(options);
  assert.deepEqual(options.buttons, [content.cancel, content.accept]);
  assert.equal(options.defaultId, CONFIRMATION_DIALOG.cancel);
  assert.equal(options.cancelId, CONFIRMATION_DIALOG.cancel);

  style = "application";
  const pending = broker.request(content);
  await flush();
  broker.dispose();
  assert.equal(await pending, false);
  assert.equal(await broker.request(content), false);
  assert.equal(broker.respond({ id: requests.at(-1).id, accepted: true }), false);
});

test(messages.logText("test.settings.confirmation-invalidated-queue"), async () => {
  const { confirmationContent, createConfirmationBroker } = load(join(root, "src/app/ipc/services/dialogs/confirmation.js"));
  /** @type {((accepted: boolean) => void) | undefined} */
  let resolveNative;
  let nativeRequests = 0;
  const broker = createConfirmationBroker({
    style: () => "system",
    native: () => {
      nativeRequests++;
      return new Promise((resolve) => {
        resolveNative = resolve;
      });
    },
    send: () => assert.fail()
  });

  const content = confirmationContent(DEFAULT_APPEARANCE.language, "quit");
  const active = broker.request(content);
  const queued = broker.request(content);
  const rejected = Promise.all([assert.rejects(active, errorId("error.app.confirmation.unavailable")), assert.rejects(queued, errorId("error.app.confirmation.unavailable"))]);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(nativeRequests, 1);
  assert.ok(resolveNative);

  broker.invalidate();
  resolveNative(true);
  await rejected;
  assert.equal(nativeRequests, 1);

  const current = broker.request(content);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(nativeRequests, 2);
  assert.ok(resolveNative);
  resolveNative(true);
  assert.equal(await current, true);
  broker.dispose();
});
