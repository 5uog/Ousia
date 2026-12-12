/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { openDatabase, createSettings, READ_ONLY_FIXTURE_SQL } from "../../fixtures/settings/persistence.fixture.mjs";
import { errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { preferencesCases as testData } from "../../fixtures/settings/regional/preferences.fixture.mjs";

const { createRegionalSettings } = load(join(root, "src/app/startup/settings/regional.js"));
const { REGIONAL_DEFINITIONS, REGIONAL_FIELD_IDS, DEFAULT_REGIONAL, regionalValues, isRegionalChange, regionalOptions } = load(join(root, "src/config/settings/regional/preferences.js"));
const { translate } = load(join(root, "src/config/shared/messages/catalog.js"));

const selected = testData.setup.selected();

test(messages.logText("test.settings.regional.persistence"), () => {
  const samples = testData.regionalPersistence;
  const path = join(root, samples.regionalDatabaseFilename);
  let database = openDatabase(path);
  let service = createRegionalSettings(createSettings(database));
  try {
    assert.deepEqual(regionalValues(service.snapshot().records), DEFAULT_REGIONAL);
    assert.deepEqual(Object.keys(selected).sort(), [...REGIONAL_FIELD_IDS].sort());
    assert.equal(new Set(Object.values(REGIONAL_DEFINITIONS).map(({ key }) => key)).size, samples.expectedSize);
    assert.deepEqual(service.observe(samples.observe), samples.expectedObserve());

    for (const [field, value] of Object.entries(selected)) {
      const request = { expectedRevision: samples.expectedRevision, field, value };
      assert.equal(isRegionalChange(request), true);
      const saved = service.change(request);
      assert.equal(saved.id, samples.expectedId);
      assert.notEqual(translate(samples.translate, saved), saved.id);
      assert.notEqual(translate(samples.translateEn, saved), saved.id);
      assert.equal(service.snapshot().records[field].value, value);
      assert.throws(() => service.change(request), errorId("error.settings.conflict"));
      assert.equal(service.change({ ...request, expectedRevision: samples.revisionAfterPreferenceChange }), null);
    }

    assert.equal(service.observe(samples.observe), null);
    const revision = service.snapshot().revision;
    const applied = service.observe(revision);
    assert.equal(applied.length, samples.expectedLength);
    assert.ok(applied.every(({ id }) => id === "log.regional.applied"));
    assert.equal(service.observe(revision), null);
    assert.equal(service.clearObservation(), true);
    assert.deepEqual(service.observe(revision), samples.expectedObserve());
    assert.equal(isRegionalChange(samples.isRegionalChange()), false);
    assert.equal(isRegionalChange(samples.isRegionalChangeExpectedRevisionFieldValue()), false);
    assert.equal(isRegionalChange(samples.unexpectedFieldRequest()), false);
    assert.ok(regionalOptions(samples.regionalOptions, samples.regionalTimezone).includes(samples.includes));

    const beforeFailure = service.snapshot();
    database.exec(READ_ONLY_FIXTURE_SQL);
    assert.throws(() => service.change(samples.change()), errorId("error.storage.settings"));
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
