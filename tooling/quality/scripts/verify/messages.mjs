/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import messages from "../../../messages/index.js";
import { readJson } from "../../../repository/src/manifest.mjs";
import { readFileSync } from "node:fs";
import { collectFiles, relativeToProject } from "../../../repository/src/files.mjs";
import { verified } from "../../../messages/src/report.mjs";
import { DIAGNOSTIC_POLICY, SOURCE_PATTERN } from "../../config/policy.mjs";
import ts from "typescript";

const toolingCatalogues = new Map();

for (const kind of ["errors", "logs"]) {
  const base = readJson(`tooling/messages/data/${kind}.json`),
    translated = readJson(`tooling/messages/data/${kind}-ja.json`);
  toolingCatalogues.set(kind, base);
  assert.deepEqual(Object.keys(base).sort(), Object.keys(translated).sort());

  for (const id of Object.keys(base)) {
    assert.ok(Array.isArray(base[id]) && Array.isArray(translated[id]));
    assert.equal(base[id].length, translated[id].length, id);
    assert.ok(base[id].length > 0 && [...base[id], ...translated[id]].every((part) => typeof part === "string"), id);
  }
}

function hasLiteralProse(node) {
  if (!node) return false;
  const parts = ts.isStringLiteralLike(node) ? [node.text] : ts.isTemplateExpression(node) ? [node.head.text, ...node.templateSpans.map((span) => span.literal.text)] : [];
  return parts.some((text) => /\p{L}/u.test(text));
}

for (const file of collectFiles(["tooling"], (path) => SOURCE_PATTERN.test(path))) {
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);

  function inspect(node) {
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const expression = node.expression;
      const args = node.arguments ?? [];
      const name = ts.isIdentifier(expression) ? expression.text : ts.isPropertyAccessExpression(expression) ? expression.name.text : null;
      let index;
      if (ts.isIdentifier(expression)) {
        if (DIAGNOSTIC_POLICY.exceptions.includes(name)) index = name === "AggregateError" ? 1 : 0;
        else if (name === "pending" || name === "assert") index = name === "pending" ? 0 : 1;
      } else if (ts.isPropertyAccessExpression(expression) && ts.isIdentifier(expression.expression)) {
        if (expression.expression.text === "console" && DIAGNOSTIC_POLICY.consoleMethods.includes(name)) index = 0;
        else if (expression.expression.text === "assert") index = DIAGNOSTIC_POLICY.assertMessageIndex[name];
      }

      const location = () => `${relativeToProject(file)}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}`;
      if (index !== undefined) assert.ok(!hasLiteralProse(args[index]), messages.errorText("tooling.messages.literal", location()));
      const rule = DIAGNOSTIC_POLICY.catalogueCalls[name];
      if (rule && args[rule.index] && ts.isStringLiteralLike(args[rule.index])) {
        const id = args[rule.index].text;
        const catalogue = toolingCatalogues.get(rule.kind);
        assert.ok(Object.hasOwn(catalogue, id), messages.errorText("tooling.messages.unknown", location(), id));
        const values = args.slice(rule.index + 1);
        if (!values.some(ts.isSpreadElement)) assert.equal(values.length, catalogue[id].length - 1, messages.errorText("tooling.messages.arguments", location(), id));
      }
    }

    ts.forEachChild(node, inspect);
  }

  inspect(source);
}

verified("tooling.verify.messages");
