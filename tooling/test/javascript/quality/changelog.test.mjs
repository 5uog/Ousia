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
import { reconcileChangelog } from "../../../repository/src/releases/changelog.mjs";
import messages from "../../../messages/src/catalog.cjs";

/** @param {import("node:test").TestContext} t */
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "ousia-changelog-"));
  const directory = join(root, RELEASE_SOURCE.notesDirectory);
  const index = join(root, CHANGELOG.path);
  mkdirSync(directory, { recursive: true });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  function save(tag, title, body = "## Changes\n\n- Preserved release content.\n") {
    writeFileSync(join(directory, `${tag}.md`), `# [${tag}] ${title}\n\n${body}`);
  }

  return { root, directory, index, save };
}

function links(index) {
  return readFileSync(index, "utf8").split("\n").filter((line) => line.startsWith("- "));
}

test(messages.logText("test.changelog.order"), (t) => {
  const { root, index, save } = fixture(t);
  reconcileChangelog(root, false);
  assert.equal(links(index).length, 0);
  assert.match(readFileSync(index, "utf8"), /[^\n]\n$/u);
  reconcileChangelog(root, true);

  save("v0.1.1-rc.4.9", "Ninth revision");
  save("v0.1.1-rc.4", "Initial revision");
  save("v0.0.0", "Origin");
  save("v0.1.1", "Stable release");
  save("v0.1.1-rc.4.10", "Tenth revision");
  save("v0.1.1-rc.9007199254740993", "Larger identifier");
  save("v0.1.1-rc.9007199254740992", "Smaller identifier");
  save("v1.0.0-rc.1", "Next major version");
  save("v0.2.0-rc.1", "Next minor version");
  save("v0.1.2-rc.1", "Next patch version");

  reconcileChangelog(root, false);

  const expected = [
    ["v1.0.0-rc.1", "Next major version"],
    ["v0.2.0-rc.1", "Next minor version"],
    ["v0.1.2-rc.1", "Next patch version"],
    ["v0.1.1", "Stable release"],
    ["v0.1.1-rc.9007199254740993", "Larger identifier"],
    ["v0.1.1-rc.9007199254740992", "Smaller identifier"],
    ["v0.1.1-rc.4.10", "Tenth revision"],
    ["v0.1.1-rc.4.9", "Ninth revision"],
    ["v0.1.1-rc.4", "Initial revision"],
    ["v0.0.0", "Origin"]
  ];
  assert.deepEqual(links(index), expected.map(([tag, title]) => `- [[${tag}] ${title}](docs/releases/${tag}.md)`));
  assert.ok(!readFileSync(index, "utf8").includes("Preserved release content."));
  reconcileChangelog(root, true);

  save("v0.0.1", "[Model] *literal* &copy; <value>");
  reconcileChangelog(root, false);
  assert.ok(links(index).includes(String.raw`- [[v0.0.1] \[Model\] \*literal\* \&copy; \<value\>](docs/releases/v0.0.1.md)`));
});

test(messages.logText("test.changelog.integrity"), (t) => {
  const { root, index, save } = fixture(t);
  const stale = { message: messages.errorText("tooling.changelog.stale", CHANGELOG.path) };
  save("v0.1.1", "Second release");
  save("v0.1.0", "First release");

  assert.throws(() => reconcileChangelog(root, true), stale);
  reconcileChangelog(root, false);

  const original = readFileSync(index, "utf8");
  const [latest, oldest] = links(index);
  const omitted = original.replace(`${oldest}\n`, "");
  const duplicated = `${original}${oldest}\n`;
  const misordered = original.replace(`${latest}\n${oldest}`, `${oldest}\n${latest}`);
  const brokenLink = original.replace("docs/releases/v0.1.0.md", "docs/releases/missing.md");
  const renamed = original.replace("First release", "Incorrect title");
  const mutations = [omitted, duplicated, misordered, brokenLink, renamed];

  for (const changed of mutations) {
    writeFileSync(index, changed);
    assert.throws(() => reconcileChangelog(root, true), stale);
    assert.equal(readFileSync(index, "utf8"), changed);

    reconcileChangelog(root, false);
    assert.equal(readFileSync(index, "utf8"), original);
    reconcileChangelog(root, true);
  }

  save("v0.1.1-rc.1", "Candidate");
  assert.throws(() => reconcileChangelog(root, true), stale);
  reconcileChangelog(root, false);
  assert.equal(links(index)[1], "- [[v0.1.1-rc.1] Candidate](docs/releases/v0.1.1-rc.1.md)");

  save("v0.1.1-rc.1", "Candidate", "## Changes\n\n- Revised body.\n");
  reconcileChangelog(root, true);

  save("v0.1.1-rc.1", "Corrected candidate");
  assert.throws(() => reconcileChangelog(root, true), stale);
  reconcileChangelog(root, false);
  assert.equal(links(index)[1], "- [[v0.1.1-rc.1] Corrected candidate](docs/releases/v0.1.1-rc.1.md)");

  rmSync(join(root, RELEASE_SOURCE.notesDirectory, "v0.1.1-rc.1.md"));
  assert.throws(() => reconcileChangelog(root, true), stale);
  reconcileChangelog(root, false);
  assert.equal(readFileSync(index, "utf8"), original);
});

test(messages.logText("test.changelog.documents"), (t) => {
  const { root, directory, index, save } = fixture(t);
  save("v0.1.1", "Stable release");
  reconcileChangelog(root, false);
  const original = readFileSync(index);

  for (const [filename, content] of [
    ["v0.1.1-rc.01.md", "# [v0.1.1-rc.01] Invalid version\n"],
    ["v0.1.0.MD", "# [v0.1.0] Invalid extension\n"],
    ["v0.1.0.md", "# [v0.1.2] Wrong tag\n"],
    ["v0.1.0.md", "# [v0.1.0] \n"],
    ["v0.1.0.md", "## [v0.1.0] Wrong heading level\n"]
  ]) {
    const file = join(directory, filename);
    writeFileSync(file, content);
    assert.throws(() => reconcileChangelog(root, false));
    assert.throws(() => reconcileChangelog(root, true));
    assert.deepEqual(readFileSync(index), original);
    rmSync(file);
  }

  const invalid = join(directory, "v0.1.0.md");
  mkdirSync(invalid);
  assert.throws(() => reconcileChangelog(root, false));
  assert.deepEqual(readFileSync(index), original);
  rmSync(invalid, { recursive: true });

  writeFileSync(invalid, Buffer.from([0xff]));
  assert.throws(() => reconcileChangelog(root, false));
  assert.deepEqual(readFileSync(index), original);
  rmSync(invalid);
  reconcileChangelog(root, true);
});
