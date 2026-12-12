/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

const { app } = require("electron");
const { DatabaseSync } = require("node:sqlite");
const { createRequire } = require("node:module");
const { existsSync, readFileSync } = require("node:fs");
const { createHash } = require("node:crypto");
const assert = require("node:assert/strict");
const { join } = require("node:path");
const { spawnSync } = require("node:child_process");

const { sqlite, parquet, readParquet, copyParquet } = require("../javascript/fixtures/build/runtime.fixture.cjs");

const { compatibilityFixture } = require("../javascript/fixtures/build/compatibility.fixture.mjs");
const { ARTIFACT_DIGEST } = require("../../tooling/build/config/release.mjs");
const { MANIFEST_PATH } = require("../../tooling/repository/config/paths.mjs");

const [directory, executable, mode, packageRoot, scripts] = process.argv.slice(-compatibilityFixture.runtimeArgumentCount);
const packaged = packageRoot !== compatibilityFixture.developmentPackageRoot;
const packageRequire = packaged ? createRequire(join(packageRoot, MANIFEST_PATH)) : require;
const { DuckDBInstance } = packageRequire("@duckdb/node-api");

if (packaged) {
  const manifest = packageRequire(`./${MANIFEST_PATH}`);
  assert.ok(existsSync(join(packageRoot, manifest.main)));
  for (const { path, sha256 } of JSON.parse(scripts)) assert.equal(createHash(ARTIFACT_DIGEST.algorithm).update(readFileSync(join(packageRoot, path))).digest(ARTIFACT_DIGEST.encoding), sha256);
}

app.setPath("userData", directory);

function native(command, path) {
  const result = spawnSync(executable, [command, path], { stdio: "inherit", windowsHide: true });
  assert.equal(result.status, 0, result.error?.message);
}

async function verify() {
  const db = new DatabaseSync(join(directory, sqlite.filename));
  try {
    assert.equal(db.prepare(sqlite.foreignKeys).get().foreign_keys, sqlite.expectedForeignKeys);
    if (mode === compatibilityFixture.writeMode) {
      db.exec(sqlite.createProbe);
      assert.throws(() => db.exec(sqlite.invalidChild));
      db.exec(sqlite.rollbackParent);
    }

    assert.equal(db.prepare(sqlite.parentCount).get().count, sqlite.expectedParentCount);
  } finally {
    db.close();
  }
  if (mode !== compatibilityFixture.writeMode) return;

  const source = join(directory, parquet.source);
  const target = join(directory, parquet.target);

  native(compatibilityFixture.writeMode, source);

  const instance = await DuckDBInstance.create(parquet.database);
  const connection = await instance.connect();

  try {
    const reader = await connection.runAndReadAll(readParquet(source));
    assert.deepEqual(reader.getRows(), parquet.expectedRows);
    await connection.run(copyParquet(source, target));
  } finally {
    connection.disconnectSync();
  }

  native(compatibilityFixture.readMode, target);
  process.stdout.write(`${JSON.stringify({ electron: process.versions.electron, node: process.versions.node, sqlite: process.versions.sqlite })}\n`);
}

app.whenReady().then(verify).then(() => app.quit(), (error) => {
  console.error(error);
  app.exit(1);
});
