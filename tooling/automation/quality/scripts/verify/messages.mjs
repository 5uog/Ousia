/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../shared/messages/cli-language.mjs";

import assert from "node:assert/strict";
import languageConfig from "../../../../shared/messages/language.cjs";
import messages from "../../../../shared/messages/catalog.cjs";
import { parseJsonSource } from "../../../../shared/repository/json-source.mjs";
import { TEST_ROOT } from "../../../../shared/repository/config/paths.mjs";
import { PRODUCT_NAME } from "../../../../shared/repository/config/manifest.mjs";
import { readFileSync, existsSync } from "node:fs";
import { absolute } from "../../../../shared/repository/filesystem/paths.mjs";
import { CURRENT_STAGE, STAGES } from "../../../../shared/repository/config/stage.mjs";
import { collectFiles, relativeToProject } from "../../../../shared/repository/filesystem/files.mjs";
import { pending, verified } from "../../../../shared/messages/report.mjs";
import { SOURCE_PATTERN } from "../../config/repository.mjs";
import { DIAGNOSTIC_POLICY } from "../../config/messages.mjs";
import ts from "typescript";

/** @param {string} path */
function readCatalog(path) {
  const text = readFileSync(absolute(path), "utf8");
  parseJsonSource(text);
  return JSON.parse(text);
}

const toolingCatalogues = new Map();

for (const kind of ["errors", "logs"]) {
  const base = readCatalog(`tooling/shared/messages/data/${kind}/en.json`),
    translated = readCatalog(`tooling/shared/messages/data/${kind}/ja.json`);
  toolingCatalogues.set(kind, base);
  assert.deepEqual(Object.keys(base).sort(), Object.keys(translated).sort());

  for (const id of Object.keys(base)) {
    assert.ok(Array.isArray(base[id]) && Array.isArray(translated[id]));
    assert.equal(base[id].length, translated[id].length, id);
    assert.ok(base[id].length > 0 && [...base[id], ...translated[id]].every((part) => typeof part === "string"), id);
  }
}

const helpEn = readCatalog("tooling/shared/messages/data/help/en.json");
const helpJa = readCatalog("tooling/shared/messages/data/help/ja.json");

assert.deepEqual(Object.keys(helpEn).sort(), Object.keys(helpJa).sort());
for (const key of ["labels", "targetDescriptions"]) {
  assert.deepEqual(Object.keys(helpEn[key]).sort(), Object.keys(helpJa[key]).sort());
  assert.ok(Object.values(helpEn[key]).every((value) => typeof value === "string" && value.length > 0));
  assert.ok(Object.values(helpJa[key]).every((value) => typeof value === "string" && value.length > 0));
}

for (const key of ["usage", "options", "examples"]) {
  assert.equal(helpEn[key].length, helpJa[key].length);
  assert.ok([...helpEn[key], ...helpJa[key]].every((value) => typeof value === "string" && value.length > 0));
}

for (const language of languageConfig.LANGUAGES) {
  const parsed = languageConfig.parseLanguageOptions(["--lang", language, "root", "--overwrite"], "en");
  assert.equal(parsed.language, language);
  assert.deepEqual(parsed.args, ["root", "--overwrite"]);
  assert.deepEqual(parsed.errors, []);

  const help = messages.helpMessagesFor(language, "root", PRODUCT_NAME);
  assert.ok(help.title.includes(PRODUCT_NAME) && !help.title.includes("__PRODUCT_NAME__"));
  assert.ok(help.options.some((option) => option.includes("--target root")));
}

assert.equal(languageConfig.parseLanguageOptions(["--locale=ja"], "en").language, "ja");
assert.equal(languageConfig.parseLanguageOptions([], "ja").language, "ja");
assert.equal(languageConfig.parseLanguageOptions(["--lang", "--help"], "en").errors[0].code, "missingValue");
assert.equal(languageConfig.parseLanguageOptions(["--lang=fr"], "en").errors[0].code, "unsupportedLanguage");
assert.equal(languageConfig.parseLanguageOptions([], "fr").errors[0].code, "unsupportedLanguage");
assert.deepEqual(languageConfig.parseLanguageOptions(["--", "--lang", "ja"], "en").args, ["--", "--lang", "ja"]);

function hasLiteralProse(node) {
  if (!node) return false;
  if (ts.isParenthesizedExpression(node)) return hasLiteralProse(node.expression);
  if (ts.isConditionalExpression(node)) return hasLiteralProse(node.whenTrue) || hasLiteralProse(node.whenFalse);

  if (ts.isBinaryExpression(node)) {
    if (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return hasLiteralProse(node.right);
    if ([ts.SyntaxKind.PlusToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(node.operatorToken.kind)) return hasLiteralProse(node.left) || hasLiteralProse(node.right);
  }

  const parts = ts.isStringLiteralLike(node) ? [node.text] : ts.isTemplateExpression(node) ? [node.head.text, ...node.templateSpans.map((span) => span.literal.text)] : [];
  return parts.some((text) => /\p{L}/u.test(text));
}

for (const file of collectFiles(["tooling", TEST_ROOT], (path) => SOURCE_PATTERN.test(path))) {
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

if (CURRENT_STAGE < STAGES.desktop) pending(messages.logText("tooling.pending.messages"));
else {
  const catalogs = collectFiles(["src/config"], (file) => /-(?:en|ja)\.json$/u.test(file));
  const ids = new Map();

  for (const file of catalogs) {
    const relative = relativeToProject(file);
    if (relative.endsWith("-ja.json")) {
      assert.ok(existsSync(absolute(relative.replace(/-ja\.json$/u, "-en.json"))), relative);
      continue;
    }

    const en = readCatalog(relative);
    const ja = readCatalog(relative.replace(/-en\.json$/u, "-ja.json"));
    assert.deepEqual(Object.keys(en).sort(), Object.keys(ja).sort());

    for (const id of Object.keys(en)) {
      assert.ok(!ids.has(id), id);
      ids.set(id, (en[id].match(/\{\w+\}/gu) ?? []).map((parameter) => parameter.slice(1, -1)));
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

      if (ts.isStringLiteralLike(node) && DIAGNOSTIC_POLICY.productIdentifier.test(node.text)) {
        const location = `${relativeToProject(file)}:${ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1}`;
        assert.ok(ids.has(node.text), messages.errorText("tooling.messages.unknown", location, node.text));
      }

      if (ts.isObjectLiteralExpression(node)) {
        const properties = node.properties.filter(ts.isPropertyAssignment);
        const id = properties.find((property) => property.name.getText(ast) === "id")?.initializer;
        const params = properties.find((property) => property.name.getText(ast) === "params")?.initializer;

        if (id && ts.isStringLiteralLike(id) && ids.has(id.text) && (!params || ts.isObjectLiteralExpression(params))) {
          const names = params && ts.isObjectLiteralExpression(params) ? params.properties.map((property) => property.name?.getText(ast)) : [];
          if (!names.includes(undefined)) {
            const location = `${relativeToProject(file)}:${ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1}`;
            assert.deepEqual([...new Set(names)].sort(), [...new Set(ids.get(id.text))].sort(), messages.errorText("tooling.messages.parameter_mismatch", location, id.text));
          }
        }
      }

      ts.forEachChild(node, verifyError);
    }

    verifyError(ast);
  }

  for (const file of collectFiles(["src/ui"], (file) => /\.tsx?$/u.test(file))) {
    const ast = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);

    function visit(node) {
      const location = () => `${relativeToProject(file)}:${ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1}`;
      if (ts.isJsxText(node)) assert.ok(!node.text.trim(), messages.errorText("tooling.messages.presentation", location()));

      if (ts.isJsxAttribute(node) && node.initializer && DIAGNOSTIC_POLICY.presentationAttributes.includes(node.name.getText(ast))) {
        const value = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
        assert.ok(!hasLiteralProse(value), messages.errorText("tooling.messages.presentation", location()));
      }

      if (ts.isJsxExpression(node) && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) {
        assert.ok(!hasLiteralProse(node.expression), messages.errorText("tooling.messages.presentation", location()));
      }

      ts.forEachChild(node, visit);
    }

    visit(ast);
  }
}

verified("tooling.verify.messages");
