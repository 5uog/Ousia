/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEPENDENCY_SCOPE } from "../../../config/dependencies.mjs";
import assert from "node:assert/strict";
import { basename } from "node:path";
import { ARTIFACT_DIGEST } from "../../../config/release.mjs";
import { SBOM } from "../../../config/sbom.mjs";
import { PRODUCT_NAME } from "../../../../repository/config/manifest.mjs";

export function property(name, value) {
  return { name, value: String(value) };
}

export function fileComponent(name, evidence, fingerprint) {
  return {
    type: SBOM.component.file,
    "bom-ref": `${evidence}:${name}`,
    name,
    hashes: [
      { alg: SBOM.hashAlgorithm, content: fingerprint.sha256 }
    ],
    properties: [property(SBOM.property.evidence, evidence), property(SBOM.property.size, fingerprint.size)]
  };
}

export function document(version, target, components) {
  return {
    bomFormat: SBOM.format,
    specVersion: SBOM.specVersion,
    version: SBOM.documentVersion,
    metadata: {
      component: { type: SBOM.component.application, name: PRODUCT_NAME, version },
      properties: [property(SBOM.property.platform, target.platform), property(SBOM.property.arch, target.arch)]
    },
    components
  };
}

export function verifySbom(bom, version, target, installers) {
  assert.deepEqual(Object.keys(bom).sort(), ["bomFormat", "components", "metadata", "specVersion", "version"]);
  assert.deepEqual(bom.metadata, document(version, target, []).metadata);
  assert.equal(bom.bomFormat, SBOM.format);
  assert.equal(bom.specVersion, SBOM.specVersion);
  assert.equal(bom.version, SBOM.documentVersion);
  assert.ok(Array.isArray(bom.components));

  const references = new Set();
  const artifacts = [];
  for (const component of bom.components) {
    assert.ok(typeof component.name === "string" && component.name.length > 0);
    assert.ok(typeof component["bom-ref"] === "string" && component["bom-ref"].length > 0 && !references.has(component["bom-ref"]));
    references.add(component["bom-ref"]);
    assert.ok(Array.isArray(component.properties));
    assert.equal(new Set(component.properties.map(({ name }) => name)).size, component.properties.length);
    assert.ok(component.properties.every((entry) => Object.keys(entry).sort().join(",") === "name,value" && typeof entry.name === "string" && entry.name.length > 0 && typeof entry.value === "string"));
    const evidence = component.properties.find(({ name }) => name === SBOM.property.evidence)?.value;

    if (component.type === SBOM.component.file) {
      assert.deepEqual(Object.keys(component).sort(), ["bom-ref", "hashes", "name", "properties", "type"]);
      assert.equal(component.hashes?.length, 1);
      assert.deepEqual(Object.keys(component.hashes[0]).sort(), ["alg", "content"]);
      assert.equal(component.hashes[0].alg, SBOM.hashAlgorithm);
      assert.match(component.hashes[0].content, ARTIFACT_DIGEST.pattern);
      const size = component.properties.find(({ name }) => name === SBOM.property.size)?.value;
      assert.ok(typeof size === "string" && Number.isSafeInteger(Number(size)) && Number(size) >= 0 && String(Number(size)) === size);
      assert.deepEqual(component, fileComponent(component.name, evidence, { size: Number(size), sha256: component.hashes[0].content }));
      if (evidence === SBOM.evidence.installer) artifacts.push(component);
      else assert.equal(evidence, SBOM.evidence.file);
    } else {
      assert.deepEqual(Object.keys(component).sort(), ["bom-ref", "name", "properties", "scope", "type", "version"]);
      assert.equal(component.type, SBOM.component.library);
      assert.ok(typeof component.version === "string" && component.version.length > 0);
      assert.ok([SBOM.evidence.archive, SBOM.evidence.runtime, SBOM.evidence.native, SBOM.evidence.lock].includes(evidence));
      const scope = component.properties.find(({ name }) => name === SBOM.property.scope)?.value;
      assert.ok(scope === DEPENDENCY_SCOPE.runtime || scope === DEPENDENCY_SCOPE.development);
      assert.equal(component.properties.length, 2);
      assert.equal(component.scope, evidence !== SBOM.evidence.lock ? SBOM.scope.required : scope === DEPENDENCY_SCOPE.development ? SBOM.scope.excluded : SBOM.scope.optional);
    }
  }

  assert.deepEqual(artifacts, installers.map((file) => fileComponent(basename(file.file), SBOM.evidence.installer, file)));
}
