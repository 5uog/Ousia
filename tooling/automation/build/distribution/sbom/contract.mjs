/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { basename } from "node:path";
import { DEPENDENCY_SCOPE } from "../../config/dependencies.mjs";
import { ARTIFACT_DIGEST } from "../../config/release.mjs";
import { SBOM } from "../../config/sbom.mjs";
import { PRODUCT_NAME } from "../../../../shared/repository/config/manifest.mjs";
import messages from "../../../../shared/messages/catalog.cjs";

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
  assert.deepEqual(Object.keys(bom).sort(), ["bomFormat", "components", "metadata", "specVersion", "version"], messages.errorText("tooling.sbom.document"));
  assert.deepEqual(bom.metadata, document(version, target, []).metadata, messages.errorText("tooling.sbom.document"));
  assert.equal(bom.bomFormat, SBOM.format, messages.errorText("tooling.sbom.document"));
  assert.equal(bom.specVersion, SBOM.specVersion, messages.errorText("tooling.sbom.document"));
  assert.equal(bom.version, SBOM.documentVersion, messages.errorText("tooling.sbom.document"));
  assert.ok(Array.isArray(bom.components), messages.errorText("tooling.sbom.document"));

  const references = new Set();
  const artifacts = [];

  for (const component of bom.components) {
    assert.ok(typeof component.name === "string" && component.name.length > 0, messages.errorText("tooling.sbom.component"));
    assert.ok(typeof component["bom-ref"] === "string" && component["bom-ref"].length > 0 && !references.has(component["bom-ref"]), messages.errorText("tooling.sbom.component"));
    references.add(component["bom-ref"]);
    assert.ok(Array.isArray(component.properties), messages.errorText("tooling.sbom.component"));
    assert.equal(new Set(component.properties.map(({ name }) => name)).size, component.properties.length, messages.errorText("tooling.sbom.component"));
    assert.ok(component.properties.every((entry) => Object.keys(entry).sort().join(",") === "name,value" && typeof entry.name === "string" && entry.name.length > 0 && typeof entry.value === "string"), messages.errorText("tooling.sbom.component"));
    const evidence = component.properties.find(({ name }) => name === SBOM.property.evidence)?.value;

    if (component.type === SBOM.component.file) {
      assert.deepEqual(Object.keys(component).sort(), ["bom-ref", "hashes", "name", "properties", "type"], messages.errorText("tooling.sbom.file"));
      assert.equal(component.hashes?.length, 1, messages.errorText("tooling.sbom.file"));
      assert.deepEqual(Object.keys(component.hashes[0]).sort(), ["alg", "content"], messages.errorText("tooling.sbom.file"));
      assert.equal(component.hashes[0].alg, SBOM.hashAlgorithm, messages.errorText("tooling.sbom.file"));
      assert.match(component.hashes[0].content, ARTIFACT_DIGEST.pattern, messages.errorText("tooling.sbom.file"));

      const size = component.properties.find(({ name }) => name === SBOM.property.size)?.value;
      assert.ok(typeof size === "string" && Number.isSafeInteger(Number(size)) && Number(size) >= 0 && String(Number(size)) === size, messages.errorText("tooling.sbom.file"));
      assert.deepEqual(component, fileComponent(component.name, evidence, { size: Number(size), sha256: component.hashes[0].content }), messages.errorText("tooling.sbom.file"));
      if (evidence === SBOM.evidence.installer) artifacts.push(component);
      else assert.equal(evidence, SBOM.evidence.file, messages.errorText("tooling.sbom.file"));
    } else {
      assert.deepEqual(Object.keys(component).sort(), ["bom-ref", "name", "properties", "scope", "type", "version"], messages.errorText("tooling.sbom.library"));
      assert.equal(component.type, SBOM.component.library, messages.errorText("tooling.sbom.library"));
      assert.ok(typeof component.version === "string" && component.version.length > 0, messages.errorText("tooling.sbom.library"));
      assert.ok([SBOM.evidence.archive, SBOM.evidence.runtime, SBOM.evidence.native, SBOM.evidence.lock].includes(evidence), messages.errorText("tooling.sbom.library"));

      const scope = component.properties.find(({ name }) => name === SBOM.property.scope)?.value;
      assert.ok(scope === DEPENDENCY_SCOPE.runtime || scope === DEPENDENCY_SCOPE.development, messages.errorText("tooling.sbom.library"));
      assert.equal(component.properties.length, 2, messages.errorText("tooling.sbom.library"));
      assert.equal(component.scope, evidence !== SBOM.evidence.lock ? SBOM.scope.required : scope === DEPENDENCY_SCOPE.development ? SBOM.scope.excluded : SBOM.scope.optional, messages.errorText("tooling.sbom.library"));
    }
  }

  assert.deepEqual(artifacts, installers.map((file) => fileComponent(basename(file.file), SBOM.evidence.installer, file)), messages.errorText("tooling.sbom.installers"));
}
