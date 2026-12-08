/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { openDatabase, createSettings, READ_ONLY_FIXTURE_SQL } from "../../fixtures/settings/persistence.fixture.mjs";
import { errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";

const { createRegionalSettings } = load(join(root, "src/app/startup/settings/regional.js"));
const { REGIONAL_DEFINITIONS, REGIONAL_FIELD_IDS, DEFAULT_REGIONAL, regionalValues, isRegionalChange, regionalOptions } = load(join(root, "src/config/settings/regional/preferences.js"));
const { translate } = load(join(root, "src/config/shared/messages/catalog.js"));

const selected = { dateFormat: "iso", timeFormat: "h24", timeZone: "Asia/Tokyo", grouping: "space", moneyPrecision: "2", percentPrecision: "3", moneyUnit: "auto", currencyFormat: "name", negativeFormat: "parentheses", positiveSign: "shown", zeroFormat: "dash", scientific: "auto" };

test(messages.logText("test.settings.regional.persistence"), () => {
  const path = join(root, "regional.sqlite3");
  let database = openDatabase(path);
  let service = createRegionalSettings(createSettings(database));
  try {
    assert.deepEqual(regionalValues(service.snapshot().records), DEFAULT_REGIONAL);
    assert.deepEqual(Object.keys(selected).sort(), [...REGIONAL_FIELD_IDS].sort());
    assert.equal(new Set(Object.values(REGIONAL_DEFINITIONS).map(({ key }) => key)).size, 12);
    assert.deepEqual(service.observe(0), []);

    for (const [field, value] of Object.entries(selected)) {
      const request = { expectedRevision: 0, field, value };
      assert.equal(isRegionalChange(request), true);
      const saved = service.change(request);
      assert.equal(saved.id, "log.regional.saved");
      assert.notEqual(translate("ja", saved), saved.id);
      assert.notEqual(translate("en", saved), saved.id);
      assert.equal(service.snapshot().records[field].value, value);
      assert.throws(() => service.change(request), errorId("error.settings.conflict"));
      assert.equal(service.change({ ...request, expectedRevision: 1 }), null);
    }

    assert.equal(service.observe(0), null);
    const revision = service.snapshot().revision;
    const applied = service.observe(revision);
    assert.equal(applied.length, 12);
    assert.ok(applied.every(({ id }) => id === "log.regional.applied"));
    assert.equal(service.observe(revision), null);
    assert.equal(service.clearObservation(), true);
    assert.deepEqual(service.observe(revision), []);
    assert.equal(isRegionalChange({ expectedRevision: 0, field: "timeZone", value: "Invalid/Zone" }), false);
    assert.equal(isRegionalChange({ expectedRevision: 0, field: "moneyPrecision", value: "19" }), false);
    assert.equal(isRegionalChange({ expectedRevision: 0, field: "grouping", value: "comma", extra: true }), false);
    assert.ok(regionalOptions("timeZone", "Asia/Tokyo").includes("Asia/Tokyo"));

    const beforeFailure = service.snapshot();
    database.exec(READ_ONLY_FIXTURE_SQL);
    assert.throws(() => service.change({ field: "grouping", value: "comma", expectedRevision: 1 }), errorId("error.storage.settings"));
    assert.deepEqual(service.snapshot(), beforeFailure);
    database.close();
    database = openDatabase(path);
    service = createRegionalSettings(createSettings(database));
    assert.deepEqual(regionalValues(service.snapshot().records), selected);
    assert.ok(Object.values(service.snapshot().records).every(({ revision }) => revision === 1));
  } finally {
    database.close();
  }
});
