/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { basename, join, normalize, relative } from "node:path";
import { extractFile, listPackage } from "@electron/asar";
import { DEPENDENCY_SCOPE } from "../../config/dependencies.mjs";
import { SBOM } from "../../config/sbom.mjs";
import { WORKER_LAYOUT, ELECTRON_DEPENDENCY } from "../../config/paths.mjs";
import { cargoMetadata } from "../../rust.mjs";
import { artifactFingerprint } from "../artifact-fingerprint.mjs";
import { npmInventory } from "../dependencies.mjs";
import { document, fileComponent, property, verifySbom } from "./contract.mjs";
import { DEPENDENCY_DIRECTORY, LOCK_PATH, MANIFEST_PATH, PROJECT_ROOT } from "../../../../shared/repository/config/paths.mjs";
import { absolute } from "../../../../shared/repository/filesystem/paths.mjs";
import { readJson } from "../../../../shared/repository/metadata/manifest.mjs";
import messages from "../../../../shared/messages/catalog.cjs";

function library(ecosystem, reference, entry, evidence, runtime) {
  const scope = runtime ? SBOM.scope.required : entry.scope === DEPENDENCY_SCOPE.development ? SBOM.scope.excluded : SBOM.scope.optional;
  return {
    type: SBOM.component.library,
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
    const packageDepth = segments[dependency + 1]?.startsWith(SBOM.packageLayout.scopedPrefix) ? SBOM.packageLayout.scopedDepth : SBOM.packageLayout.unscopedDepth;
    if (dependency >= 0 && segments.at(-1) === MANIFEST_PATH && segments.length - dependency - 1 === packageDepth) assert.ok(expected.has(path), messages.errorText("tooling.sbom.package", path));
  }

  for (const entry of packages) {
    const manifest = `${entry.path}/${MANIFEST_PATH}`;
    const packaged = paths.has(manifest);

    if (packaged) {
      const actual = JSON.parse(extractFile(archive, normalize(manifest)).toString("utf8"));
      assert.equal(actual.name, entry.name, messages.errorText("tooling.sbom.package", entry.path));
      assert.equal(actual.version, entry.version, messages.errorText("tooling.sbom.package", entry.path));
    }

    const runtime = entry.path === ELECTRON_DEPENDENCY.directory;
    if (runtime) assert.ok(entry.installed, messages.errorText("tooling.sbom.package", entry.path));
    const evidence = packaged ? SBOM.evidence.archive : runtime ? SBOM.evidence.runtime : SBOM.evidence.lock;
    components.push(library(SBOM.ecosystem.npm, entry.path, { ...entry, scope: runtime || packaged ? DEPENDENCY_SCOPE.runtime : entry.scope }, evidence, packaged || runtime));
  }

  return components;
}

function cargoComponents(target) {
  const graph = cargoMetadata();
  const selected = cargoMetadata([SBOM.cargoPlatformArgument, target.rustTarget]);
  const worker = selected.packages.find(({ name, id }) => name === WORKER_LAYOUT.executable && selected.workspace_members.includes(id));
  assert.ok(worker, messages.errorText("tooling.sbom.worker"));

  const nodes = new Map(/** @type {[string, any][]} */ (selected.resolve.nodes.map((node) => [node.id, node])));
  const runtime = new Set();
  const pending = [worker.id];

  while (pending.length) {
    const id = pending.pop();
    if (runtime.has(id)) continue;
    runtime.add(id);
    const node = nodes.get(id);
    assert.ok(node, messages.errorText("tooling.sbom.worker"));
    for (const dep of node.deps) if (dep.dep_kinds.some(({ kind }) => kind === null)) pending.push(dep.pkg);
  }

  return graph.packages.map((pkg) => {
    const shipped = runtime.has(pkg.id);
    return library(SBOM.ecosystem.cargo, `${pkg.name}@${pkg.version}:${pkg.source ?? SBOM.workspaceSource}`, { ...pkg, scope: shipped ? DEPENDENCY_SCOPE.runtime : DEPENDENCY_SCOPE.development }, shipped ? SBOM.evidence.native : SBOM.evidence.lock, shipped);
  });
}

async function inventoryFiles(root, directory = root) {
  const components = [];

  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) components.push(...await inventoryFiles(root, path));
    else if (entry.isFile()) {
      const fingerprint = await artifactFingerprint(path, { allowEmpty: true });
      components.push(fileComponent(relative(root, path).replaceAll("\\", "/"), SBOM.evidence.file, fingerprint));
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
