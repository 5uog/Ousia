/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

const { readFileSync } = require("node:fs");
const { join } = require("node:path");

/** @param {string} name */
const readSql = (name) => readFileSync(join(__dirname, "sql", `${name}.sql`), "utf8");

const sqlite = Object.freeze({
  filename: "probe.sqlite",

  foreignKeys: readSql("foreign-keys"),
  createProbe: readSql("create-probe"),
  invalidChild: readSql("invalid-child"),
  rollbackParent: readSql("rollback-parent"),
  parentCount: readSql("parent-count"),

  expectedForeignKeys: 1,
  expectedParentCount: 1
});

const parquet = Object.freeze({
  source: "rust.parquet",
  target: "duckdb.parquet",
  database: ":memory:",
  read: readSql("read-parquet"),
  copy: readSql("copy-parquet"),

  expectedRows: Object.freeze([
    ["123.45", "1970-01-01"],
    [null, "1970-01-02"],
    ["-1.00", null]
  ])
});

/** @param {string} path */
const sqlPath = (path) => `'${path.replaceAll("'", "''")}'`;

/** @param {string} source */
const readParquet = (source) => parquet.read.replace("__SOURCE__", () => sqlPath(source));

/** @param {string} source @param {string} target */
const copyParquet = (source, target) => parquet.copy.replace(/__SOURCE__|__TARGET__/gu, (marker) => sqlPath(marker === "__SOURCE__" ? source : target));

module.exports = { sqlite, parquet, readParquet, copyParquet };
