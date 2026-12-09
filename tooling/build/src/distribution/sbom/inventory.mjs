/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createReadStream, readdirSync, statSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { extractFile, listPackage } from "@electron/asar";
import { SBOM } from "../../../config/sbom.mjs";
import { WORKER_LAYOUT } from "../../../config/paths.mjs";
import { cargoMetadata } from "../../rust.mjs";
import { npmInventory } from "../dependencies.mjs";
import { document, fileComponent, property, verifySbom } from "./contract.mjs";
import { DEPENDENCY_DIRECTORY, LOCK_PATH, MANIFEST_PATH, PROJECT_ROOT } from "../../../../repository/config/paths.mjs";
import { absolute } from "../../../../repository/src/filesystem/paths.mjs";
import { readJson } from "../../../../repository/src/metadata/manifest.mjs";

function library(ecosystem, reference, entry, evidence, runtime) {
  const scope = runtime ? "required" : entry.scope === "development" ? "excluded" : "optional";
  return {
    type: "library",
    "bom-ref": `${ecosystem}:${reference}`,
    name: entry.name,
    version: entry.version,
    scope,
    properties: [property(SBOM.property.scope, entry.scope), property(SBOM.property.evidence, evidence)]
  };
}

function npmComponents(archive) {
  const paths = new Set(listPackage(archive, SBOM.archiveListing).map((path) => path.replaceAll("\\", "/").replace(/^\//u, "")));
  const components = [];
  const packages = npmInventory(PROJECT_ROOT, readJson(LOCK_PATH).packages);
  const expected = new Set(packages.map(({ path }) => `${path}/${MANIFEST_PATH}`));
  for (const path of paths) {
    const segments = path.split("/");
    const dependency = segments.lastIndexOf(DEPENDENCY_DIRECTORY);
    const packageDepth = segments[dependency + 1]?.startsWith("@") ? 3 : 2;
    if (dependency >= 0 && segments.at(-1) === MANIFEST_PATH && segments.length - dependency - 1 === packageDepth) assert.ok(expected.has(path), path);
  }

  for (const entry of packages) {
    const manifest = `${entry.path}/${MANIFEST_PATH}`;
    const packaged = paths.has(manifest);
    if (packaged) {
      const actual = JSON.parse(extractFile(archive, manifest).toString("utf8"));
      assert.equal(actual.name, entry.name);
      assert.equal(actual.version, entry.version);
    }

    const runtime = entry.path === `${DEPENDENCY_DIRECTORY}/electron`;
    if (runtime) assert.ok(entry.installed);
    const evidence = packaged ? SBOM.evidence.archive : runtime ? SBOM.evidence.runtime : SBOM.evidence.lock;
    components.push(library("npm", entry.path, { ...entry, scope: runtime || packaged ? "runtime" : entry.scope }, evidence, packaged || runtime));
  }
  return components;
}

function cargoComponents(target) {
  const graph = cargoMetadata();
  const selected = cargoMetadata(["--filter-platform", target.rustTarget]);
  const worker = selected.packages.find(({ name, id }) => name === WORKER_LAYOUT.executable && selected.workspace_members.includes(id));
  assert.ok(worker);

  const nodes = new Map(/** @type {[string, any][]} */ (selected.resolve.nodes.map((node) => [node.id, node])));
  const runtime = new Set();
  const pending = [worker.id];
  while (pending.length) {
    const id = pending.pop();
    if (runtime.has(id)) continue;
    runtime.add(id);
    const node = nodes.get(id);
    assert.ok(node);
    for (const dep of node.deps) if (dep.dep_kinds.some(({ kind }) => kind === null)) pending.push(dep.pkg);
  }

  return graph.packages.map((pkg) => {
    const shipped = runtime.has(pkg.id);
    return library("cargo", `${pkg.name}@${pkg.version}:${pkg.source ?? "workspace"}`, { ...pkg, scope: shipped ? "runtime" : "development" }, shipped ? SBOM.evidence.native : SBOM.evidence.lock, shipped);
  });
}

async function inventoryFiles(root, directory = root) {
  const components = [];
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) components.push(...await inventoryFiles(root, path));
    else if (entry.isFile()) {
      const hash = createHash("sha256");
      for await (const chunk of createReadStream(path)) hash.update(chunk);
      components.push(fileComponent(relative(root, path).replaceAll("\\", "/"), SBOM.evidence.file, { size: statSync(path).size, sha256: hash.digest("hex") }));
    }
  }
  return components;
}

export async function createSbom(version, target, installers) {
  const npm = npmComponents(absolute(join(target.resources, SBOM.archive)));
  const cargo = cargoComponents(target);
  const files = await inventoryFiles(absolute(target.directory));
  const bom = document(version, target, [...npm, ...cargo, ...files, ...installers.map((file) => fileComponent(basename(file.file), SBOM.evidence.installer, file))]);

  verifySbom(bom, version, target, installers);
  return bom;
}
