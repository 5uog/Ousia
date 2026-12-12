/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CHANGELOG } from "../../../repository/config/changelog.mjs";
import { RELEASE_SOURCE } from "../../../repository/config/manifest.mjs";
import { reconcileChangelog } from "../../../repository/src/changelog.mjs";
import { changelogFixture, expectedOrder, releaseInputs, malformedDocuments } from "../fixtures/quality/changelog.fixture.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { changelogCases as testData } from "../fixtures/quality/changelog.fixture.mjs";

/** @param {import("node:test").TestContext} t */
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), changelogFixture.temporaryScope));
  const directory = join(root, RELEASE_SOURCE.notesDirectory);
  const index = join(root, CHANGELOG.path);
  mkdirSync(directory, { recursive: true });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  /** @param {string} tag @param {string} title @param {string} body */
  function save(tag, title, body = changelogFixture.body) {
    writeFileSync(join(directory, `${tag}${changelogFixture.extension}`), `# [${tag}] ${title}\n\n${body}`);
  }

  return { root, directory, index, save };
}

function links(index) {
  return readFileSync(index, "utf8").split(testData.setup.split).filter((line) => line.startsWith(testData.setup.startsWith));
}

test(messages.logText("test.changelog.order"), (t) => {
  const samples = testData.changelogOrder;
  const { root, index, save } = fixture(t);
  reconcileChangelog(root, samples.reconcileChangelogSecond);
  assert.equal(links(index).length, 0);
  assert.match(readFileSync(index, "utf8"), samples.expectedReadFileSync());
  reconcileChangelog(root, samples.reconcileChangelogSecondEnabled);

  for (const [tag, title] of releaseInputs) save(tag, title);

  reconcileChangelog(root, samples.reconcileChangelogSecond);

  assert.deepEqual(links(index), expectedOrder.map(([tag, title]) => `- [[${tag}] ${title}](${changelogFixture.linkDirectory}/${tag}${changelogFixture.extension})`));
  assert.ok(!readFileSync(index, "utf8").includes(changelogFixture.bodyMarker));
  reconcileChangelog(root, samples.reconcileChangelogSecondEnabled);

  save(changelogFixture.escapedTag, changelogFixture.escapedTitle);
  reconcileChangelog(root, samples.reconcileChangelogSecond);
  assert.ok(links(index).includes(changelogFixture.escapedLink));

  const range = join(root, RELEASE_SOURCE.notesDirectory, `${changelogFixture.rangeTag}${changelogFixture.extension}`);
  writeFileSync(range, `# [${changelogFixture.rangeLabel}] ${changelogFixture.rangeTitle}\n\n${changelogFixture.body}`);
  reconcileChangelog(root, samples.reconcileChangelogSecond);
  assert.ok(links(index).includes(changelogFixture.rangeLink));
  reconcileChangelog(root, samples.reconcileChangelogSecondEnabled);
});

test(messages.logText("test.changelog.integrity"), (t) => {
  const samples = testData.changelogIntegrity;
  const { root, index, save } = fixture(t);
  const stale = { message: messages.errorText("tooling.changelog.stale", CHANGELOG.path) };
  save(changelogFixture.stableTag, changelogFixture.latestTitle);
  save(changelogFixture.earlierTag, changelogFixture.earlierTitle);

  assert.throws(() => reconcileChangelog(root, samples.reconcileChangelogSecond), stale);
  reconcileChangelog(root, samples.reconcileChangelogSecondDisabled);

  const original = readFileSync(index, "utf8");
  const [latest, oldest] = links(index);
  const omitted = original.replace(`${oldest}\n`, samples.replaceSecond);
  const duplicated = `${original}${oldest}\n`;
  const misordered = original.replace(`${latest}\n${oldest}`, `${oldest}\n${latest}`);
  const brokenLink = original.replace(`${changelogFixture.linkDirectory}/${changelogFixture.earlierTag}${changelogFixture.extension}`, changelogFixture.missingLink);
  const renamed = original.replace(changelogFixture.earlierTitle, changelogFixture.incorrectTitle);
  const mutations = [omitted, duplicated, misordered, brokenLink, renamed];

  for (const changed of mutations) {
    writeFileSync(index, changed);
    assert.throws(() => reconcileChangelog(root, samples.reconcileChangelogSecond), stale);
    assert.equal(readFileSync(index, "utf8"), changed);

    reconcileChangelog(root, samples.reconcileChangelogSecondDisabled);
    assert.equal(readFileSync(index, "utf8"), original);
    reconcileChangelog(root, samples.reconcileChangelogSecond);
  }

  save(changelogFixture.candidateTag, changelogFixture.candidateTitle);
  assert.throws(() => reconcileChangelog(root, samples.reconcileChangelogSecond), stale);
  reconcileChangelog(root, samples.reconcileChangelogSecondDisabled);
  assert.equal(links(index)[1], changelogFixture.candidateLink);

  save(changelogFixture.candidateTag, changelogFixture.candidateTitle, changelogFixture.revisedBody);
  reconcileChangelog(root, samples.reconcileChangelogSecond);

  save(changelogFixture.candidateTag, changelogFixture.revisedTitle);
  assert.throws(() => reconcileChangelog(root, samples.reconcileChangelogSecond), stale);
  reconcileChangelog(root, samples.reconcileChangelogSecondDisabled);
  assert.equal(links(index)[1], changelogFixture.revisedLink);

  rmSync(join(root, RELEASE_SOURCE.notesDirectory, `${changelogFixture.candidateTag}${changelogFixture.extension}`));
  assert.throws(() => reconcileChangelog(root, samples.reconcileChangelogSecond), stale);
  reconcileChangelog(root, samples.reconcileChangelogSecondDisabled);
  assert.equal(readFileSync(index, "utf8"), original);
});

test(messages.logText("test.changelog.documents"), (t) => {
  const samples = testData.changelogDocuments;
  const { root, directory, index, save } = fixture(t);
  save(changelogFixture.stableTag, changelogFixture.stableTitle);
  reconcileChangelog(root, samples.reconcileChangelogSecond);
  const original = readFileSync(index);

  for (const [filename, content] of malformedDocuments) {
    const file = join(directory, filename);
    writeFileSync(file, content);
    assert.throws(() => reconcileChangelog(root, samples.reconcileChangelogSecond));
    assert.throws(() => reconcileChangelog(root, samples.reconcileChangelogSecondEnabled));
    assert.deepEqual(readFileSync(index), original);
    rmSync(file);
  }

  const invalid = join(directory, changelogFixture.invalidFilename);
  mkdirSync(invalid);
  assert.throws(() => reconcileChangelog(root, samples.reconcileChangelogSecond));
  assert.deepEqual(readFileSync(index), original);
  rmSync(invalid, { recursive: true });

  writeFileSync(invalid, Buffer.from(changelogFixture.invalidBytes));
  assert.throws(() => reconcileChangelog(root, samples.reconcileChangelogSecond));
  assert.deepEqual(readFileSync(index), original);
  rmSync(invalid);
  reconcileChangelog(root, samples.reconcileChangelogSecondEnabled);
});
