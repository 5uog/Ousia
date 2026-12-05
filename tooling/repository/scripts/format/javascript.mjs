/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../messages/src/cli-language.mjs";

import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import { collectFiles, relativeToProject } from "../../src/files.mjs";
import { SOURCE_ROOTS } from "../../config/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";

const K = ts.SyntaxKind;
const listOwners = new Set([K.ArrayLiteralExpression, K.ArrayBindingPattern, K.ObjectLiteralExpression, K.ObjectBindingPattern, K.NamedImports, K.NamedExports, K.CallExpression, K.NewExpression, K.FunctionDeclaration, K.FunctionExpression, K.ArrowFunction, K.MethodDeclaration, K.MethodSignature, K.Constructor, K.GetAccessor, K.SetAccessor, K.FunctionType, K.ConstructorType, K.CallSignature, K.ConstructSignature, K.TypeReference, K.TupleType, K.TypeAliasDeclaration, K.InterfaceDeclaration, K.ClassDeclaration, K.ClassExpression]);
const expressionOwners = new Set([K.ParenthesizedExpression, K.BinaryExpression, K.ConditionalExpression, K.PropertyAccessExpression, K.ElementAccessExpression, K.AsExpression, K.SatisfiesExpression, K.UnionType, K.IntersectionType, K.VariableDeclaration, K.ArrowFunction, K.ImportDeclaration, K.ExportDeclaration, K.JsxExpression]);

const opening = new Map([
  [K.OpenParenToken, K.CloseParenToken],
  [K.OpenBracketToken, K.CloseBracketToken],
  [K.OpenBraceToken, K.CloseBraceToken],
  [K.LessThanToken, K.GreaterThanToken]
]);

const blockOwners = new Set([K.Block, K.ModuleBlock, K.ClassDeclaration, K.ClassExpression, K.InterfaceDeclaration, K.TypeLiteral, K.EnumDeclaration, K.CaseBlock]);
const collectionKinds = new Set([K.ArrayLiteralExpression, K.ObjectLiteralExpression, K.ArrayBindingPattern, K.ObjectBindingPattern]);
const compositeKinds = new Set([...collectionKinds, K.FunctionExpression, K.ArrowFunction, K.ClassExpression, K.MethodDeclaration, K.GetAccessor, K.SetAccessor]);
const tightLeft = new Set([K.OpenParenToken, K.OpenBracketToken, K.DotToken, K.QuestionDotToken, K.LessThanToken]);
const tightRight = new Set([K.CloseParenToken, K.CloseBracketToken, K.CommaToken, K.SemicolonToken, K.DotToken, K.QuestionDotToken, K.GreaterThanToken]);

function parse(file, text) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const options = {
    target: ts.ScriptTarget.Latest,
    jsx: ts.JsxEmit.Preserve,
    allowJs: true,
    noLib: true,
    noResolve: true,
    types: []
  };
  const host = ts.createCompilerHost(options);

  host.getSourceFile = () => source;
  const program = ts.createProgram([file], options, host);
  const diagnostics = program.getSyntacticDiagnostics(source);

  if (diagnostics.length) throw new Error(messages.errorText("tooling.format.js.invalid", file, diagnostics.map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n")).join("\n")));
  return source;
}

function fingerprint(node, source) {
  const children = node.getChildren(source);
  return children.length ? [node.kind, children.map((child) => fingerprint(child, source))] : [node.kind, node.kind === K.JsxText ? node.getFullText(source) : node.getText(source)];
}

function compact(file, text) {
  const source = parse(file, text);
  const edits = new Map();

  function join(left, right) {
    if (!left || !right) return;

    const start = left.end;
    const end = right.getStart(source);
    const gap = text.slice(start, end);

    if (end <= start || !gap.includes("\n") || !/^[\t\r\n ]+$/u.test(gap)) return;
    // A blank line is an authored group boundary, even inside a collection.
    if (/\n[\t ]*\r?\n/u.test(gap)) return;

    const replacement = tightLeft.has(left.kind) || tightRight.has(right.kind) ? "" : " ";
    edits.set(start, { start, end, replacement });
  }

  function declarationBoundary(left, right) {
    if ((ts.isFunctionDeclaration(left) && !left.body) || (ts.isFunctionDeclaration(right) && !right.body)) return false;

    return [left, right].some((node) => (ts.isFunctionDeclaration(node) && Boolean(node.body)) || ts.isClassDeclaration(node));
  }

  function split(left, right, indent, separate = false) {
    const start = left.end;
    const end = right.getStart(source);
    const gap = text.slice(start, end);

    if (end < start) return;

    if (gap.includes("\n")) {
      if (separate && /^\n[ \t]*$/u.test(gap)) edits.set(start, { start, end, replacement: `\n${gap}` });
      return;
    }

    if (!/^[\t ]*$/u.test(gap)) return;

    edits.set(start, { start, end, replacement: `${separate ? "\n\n" : "\n"}${indent}` });
  }

  function structuredCollection(node, list) {
    if (!collectionKinds.has(node.kind)) return false;
    const items = list.getChildren(source);
    const grouped = items.some((item, index) => index > 0 && /\n[\t ]*\r?\n/u.test(text.slice(items[index - 1].end, item.getStart(source))));

    return grouped || items.some((item) => compositeKinds.has(item.kind) || compositeKinds.has(item.initializer?.kind) || compositeKinds.has(item.name?.kind) || compositeKinds.has(item.expression?.kind));
  }

  function blockIndent(left) {
    const lineStart = text.lastIndexOf("\n", left.getStart(source) - 1) + 1;
    return text.slice(lineStart).match(/^[ \t]*/u)[0];
  }

  function arrangeBlock(list, left, right) {
    const items = list.getChildren(source);

    if (!items.length) {
      join(left, right);
      return;
    }

    const indent = blockIndent(left);
    const sequence = [left, ...items, right];

    for (let index = 1; index < sequence.length; index++) {
      const previous = sequence[index - 1];
      const next = sequence[index];
      if (next === right) split(previous, next, indent);
      else if (next.kind === K.CommaToken) join(previous, next);
      else split(previous, next, `${indent}  `, previous !== left && declarationBoundary(previous, next));
    }
  }

  function arrangeCollection(node, list, left, right) {
    const items = list.getChildren(source);

    if (!items.length || !structuredCollection(node, list)) {
      joinSequence([left, ...items, right]);
      return;
    }

    const indent = blockIndent(left);
    const sequence = [left, ...items, right];

    for (let index = 1; index < sequence.length; index++) {
      const previous = sequence[index - 1];
      const next = sequence[index];
      if (next === right) split(previous, next, indent);
      else if (previous === left || previous.kind === K.CommaToken) split(previous, next, `${indent}  `);
      else join(previous, next);
    }
  }

  function joinSequence(nodes) {
    for (let index = 1; index < nodes.length; index++) join(nodes[index - 1], nodes[index]);
  }

  function visit(node) {
    if (ts.isJSDoc(node)) return;

    const children = node.getChildren(source);

    for (let index = 1; index + 1 < children.length; index++) {
      const list = children[index];
      const left = children[index - 1];
      const right = children[index + 1];

      if (list.kind !== K.SyntaxList || opening.get(left.kind) !== right.kind) continue;

      if (left.kind === K.OpenBraceToken && blockOwners.has(node.kind)) arrangeBlock(list, left, right);
      else if (listOwners.has(node.kind)) arrangeCollection(node, list, left, right);
    }

    if (node.kind === K.SourceFile) {
      const statements = node.statements;

      for (let index = 1; index < statements.length; index++) split(statements[index - 1], statements[index], "", declarationBoundary(statements[index - 1], statements[index]));
    }

    if (expressionOwners.has(node.kind)) {
      joinSequence(children.flatMap((child) => child.kind === K.SyntaxList ? child.getChildren(source) : [child]));
    }

    if ([K.IfStatement, K.WhileStatement, K.ForStatement, K.ForInStatement, K.ForOfStatement, K.SwitchStatement, K.WithStatement, K.DoStatement, K.CatchClause].includes(node.kind)) {
      const start = children.findIndex((child) => child.kind === K.OpenParenToken);
      const end = children.findIndex((child, index) => index > start && child.kind === K.CloseParenToken);
      if (start >= 0 && end > start) joinSequence(children.slice(start, end + 1));
    }

    if ([K.JsxOpeningElement, K.JsxSelfClosingElement].includes(node.kind)) {
      joinSequence(children.flatMap((child) => child.kind === K.JsxAttributes ? child.properties : [child]));
    }

    for (const child of children) visit(child);
  }

  visit(source);

  let result = text;
  let boundary = text.length;

  for (const { start, end, replacement } of [...edits.values()].sort((left, right) => right.start - left.start)) {
    if (end > boundary) throw new Error(messages.errorText("tooling.format.js.overlap", file));

    result = result.slice(0, start) + replacement + result.slice(end);
    boundary = start;
  }

  if (result !== text) {
    const formatted = parse(file, result);
    if (JSON.stringify(fingerprint(source, source)) !== JSON.stringify(fingerprint(formatted, formatted))) throw new Error(messages.errorText("tooling.format.js.syntax", file));
  }

  return result;
}

const check = process.argv[2] === "check";
const changes = [];
const files = collectFiles([...SOURCE_ROOTS], (name) => /\.(?:[cm]?js|[cm]?ts|tsx)$/u.test(name));

for (const file of files) {
  const original = readFileSync(file, "utf8");
  const formatted = compact(file, original);

  if (original === formatted) continue;
  changes.push({ file, formatted });
}

// Validate every candidate before modifying any file.
for (const { file, formatted } of changes) {
  if (check) console.error(messages.errorText("tooling.format.js.layout", relativeToProject(file)));
  else {
    writeFileSync(file, formatted, "utf8");
    console.log(messages.logText("tooling.format.rewritten", relativeToProject(file)));
  }
}

if (check) {
  if (changes.length) process.exitCode = 1;
} else console.log(messages.logText("tooling.format.completed", files.length, changes.length));
