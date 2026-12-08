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

const [directory, executable, mode, packageRoot, scripts] = process.argv.slice(-5);
const packaged = packageRoot !== "development";
const packageRequire = packaged ? createRequire(join(packageRoot, "package.json")) : require;
const { DuckDBInstance } = packageRequire("@duckdb/node-api");

if (packaged) {
  const manifest = packageRequire("./package.json");
  assert.ok(existsSync(join(packageRoot, manifest.main)));
  for (const { path, sha256 } of JSON.parse(scripts)) assert.equal(createHash("sha256").update(readFileSync(join(packageRoot, path))).digest("hex"), sha256);
}

app.setPath("userData", directory);

function native(command, path) {
  const result = spawnSync(executable, [command, path], { stdio: "inherit", windowsHide: true });
  assert.equal(result.status, 0, result.error?.message);
}

async function verify() {
  const db = new DatabaseSync(join(directory, "probe.sqlite"));
  try {
    assert.equal(db.prepare("PRAGMA foreign_keys").get().foreign_keys, 1);
    if (mode === "write") {
      db.exec("CREATE TABLE parent(id INTEGER PRIMARY KEY); CREATE TABLE child(id INTEGER REFERENCES parent(id)); BEGIN; INSERT INTO parent VALUES(1); INSERT INTO child VALUES(1); COMMIT");
      assert.throws(() => db.exec("INSERT INTO child VALUES(2)"));
      db.exec("BEGIN; INSERT INTO parent VALUES(2); ROLLBACK");
    }

    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM parent").get().count, 1);
  } finally {
    db.close();
  }
  if (mode !== "write") return;

  const source = join(directory, "rust.parquet");
  const target = join(directory, "duckdb.parquet");

  native("write", source);

  const instance = await DuckDBInstance.create(":memory:");
  const connection = await instance.connect();
  const sqlPath = (path) => `'${path.replaceAll("'", "''")}'`;

  try {
    const reader = await connection.runAndReadAll(`SELECT CAST(amount AS VARCHAR), CAST(day AS VARCHAR) FROM read_parquet(${sqlPath(source)}) ORDER BY day NULLS LAST`);
    assert.deepEqual(reader.getRows(), [
      ["123.45", "1970-01-01"],
      [null, "1970-01-02"],
      ["-1.00", null]
    ]);
    await connection.run(`COPY (SELECT * FROM read_parquet(${sqlPath(source)}) ORDER BY day NULLS LAST) TO ${sqlPath(target)} (FORMAT PARQUET, COMPRESSION UNCOMPRESSED)`);
  } finally {
    connection.disconnectSync();
  }

  native("read", target);
  process.stdout.write(`${JSON.stringify({ electron: process.versions.electron, node: process.versions.node, sqlite: process.versions.sqlite })}\n`);
}

app.whenReady().then(verify).then(() => app.quit(), (error) => {
  console.error(error);
  app.exit(1);
});
