/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import messages from "../../../messages/index.js";
import { readJson } from "../../../repository/src/manifest.mjs";
import { readFileSync, existsSync } from "node:fs";
import { absolute } from "../../../repository/src/paths.mjs";
import { CURRENT_STAGE } from "../../../repository/config/stage.mjs";
import { collectFiles, relativeToProject } from "../../../repository/src/files.mjs";
import { pending, verified } from "../../../messages/src/report.mjs";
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

if (CURRENT_STAGE < 4) pending(messages.logText("tooling.pending.messages"));
else {
  const catalogs = collectFiles(["src/config"], (file) => /-(?:en|ja)\.json$/u.test(file));
  const ids = new Set();

  for (const file of catalogs) {
    const relative = relativeToProject(file);
    if (relative.endsWith("-ja.json")) {
      assert.ok(existsSync(absolute(relative.replace(/-ja\.json$/u, "-en.json"))), relative);
      continue;
    }

    const en = readJson(relative);
    const ja = readJson(relative.replace(/-en\.json$/u, "-ja.json"));
    assert.deepEqual(Object.keys(en).sort(), Object.keys(ja).sort());

    for (const id of Object.keys(en)) {
      assert.ok(!ids.has(id), id);
      ids.add(id);
      assert.deepEqual((en[id].match(/\{\w+\}/gu) ?? []).sort(), (ja[id].match(/\{\w+\}/gu) ?? []).sort(), id);
    }
  }

  assert.ok(ids.size, messages.errorText("tooling.messages.empty"));

  for (const file of collectFiles(["src"], (file) => /\.tsx?$/u.test(file))) {
    const ast = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);

    function verifyError(node) {
      if ((ts.isNewExpression(node) || ts.isCallExpression(node)) && ts.isIdentifier(node.expression)) {
        assert.ok(!DIAGNOSTIC_POLICY.exceptions.includes(node.expression.text), messages.errorText("tooling.quality.unstructured_exception", relativeToProject(file)));
      }

      if (ts.isPropertyAssignment(node) && node.name.getText(ast) === "id" && ts.isStringLiteral(node.initializer)) {
        const id = node.initializer.text;
        if (/^(?:error|log|ui)\./u.test(id)) assert.ok(ids.has(id), `${relativeToProject(file)}: ${id}`);
      }

      ts.forEachChild(node, verifyError);
    }

    verifyError(ast);
  }

  for (const file of collectFiles(["src/ui"], (file) => /\.tsx?$/u.test(file))) {
    const ast = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);

    function visit(node) {
      if (ts.isJsxText(node)) assert.ok(!node.text.trim(), `${file}: ${node.text}`);

      if (ts.isJsxAttribute(node) && node.initializer && ts.isStringLiteral(node.initializer)) {
        const localizedAttribute = /^(?:title|aria-label|alt|placeholder)$/u.test(node.name.getText(ast));

        if (localizedAttribute) {
          assert.ok(!node.initializer.text.trim(), `${file}: ${node.initializer.text}`);
        }
      }

      ts.forEachChild(node, visit);
    }

    visit(ast);
  }
}

verified("tooling.verify.messages");
