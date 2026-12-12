/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../shared/messages/cli-language.mjs";

import { createRequire } from "node:module";
import path from "node:path";
import { collectFiles, readUtf8, relativeToProject } from "../../../../shared/repository/filesystem/files.mjs";

const require = createRequire(import.meta.url);
const { errorText } = require("../../../../shared/messages/catalog.cjs");
const { logText } = require("../../../../shared/messages/catalog.cjs");

const cssFiles = collectFiles(["src"], (filePath) => path.extname(filePath) === ".css");
const failures = [];
const knownCustomProperties = new Set();
const customPropertyReferences = new Map();

function stripComments(source, relativePath) {
  let output = "";
  let index = 0;

  while (index < source.length) {
    if (source[index] === "/" && source[index + 1] === "*") {
      const end = source.indexOf("*/", index + 2);
      if (end === -1) {
        failures.push(errorText("tooling.quality.lint_css.issue_01", () => relativePath));
        return output;
      }

      output += source.slice(index, end + 2).replace(/[^\n]/g, " ");
      index = end + 2;
      continue;
    }

    output += source[index];
    index += 1;
  }

  return output;
}

function verifyBalancedSyntax(source, relativePath) {
  const pairs = new Map([
    ["{", "}"],
    ["(", ")"],
    ["[", "]"]
  ]);

  const closing = new Set(pairs.values());
  const stack = [];
  let quote = null;
  let escaped = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quote) {
      if (escaped) {
        escaped = false;
      } else if (character === "\\") {
        escaped = true;
      } else if (character === quote) {
        quote = null;
      } else if (character === "\n") {
        failures.push(errorText("tooling.quality.lint_css.issue_02", () => relativePath, () => source.slice(0, index).split("\n").length));
        return;
      }

      continue;
    }

    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }

    if (pairs.has(character)) {
      stack.push({ character, index });
      continue;
    }

    if (closing.has(character)) {
      const opening = stack.pop();
      if (!opening || pairs.get(opening.character) !== character) {
        failures.push(errorText("tooling.quality.lint_css.issue_03", () => relativePath, () => source.slice(0, index).split("\n").length, () => character));
        return;
      }
    }
  }

  if (quote) {
    failures.push(errorText("tooling.quality.lint_css.issue_04", () => relativePath));
  }

  if (stack.length > 0) {
    const opening = stack[stack.length - 1];
    failures.push(errorText("tooling.quality.lint_css.issue_05", () => relativePath, () => source.slice(0, opening.index).split("\n").length, () => opening.character));
  }
}

for (const filePath of cssFiles) {
  const relativePath = relativeToProject(filePath);
  const source = readUtf8(filePath);
  const withoutComments = stripComments(source, relativePath);

  verifyBalancedSyntax(withoutComments, relativePath);

  if (/@import\b/i.test(withoutComments)) {
    failures.push(errorText("tooling.quality.lint_css.issue_06", () => relativePath));
  }
  if (/expression\s*\(/i.test(withoutComments)) {
    failures.push(errorText("tooling.quality.lint_css.issue_07", () => relativePath));
  }
  if (/url\s*\(\s*["']?\s*javascript:/i.test(withoutComments)) {
    failures.push(errorText("tooling.quality.lint_css.issue_08", () => relativePath));
  }

  for (const match of withoutComments.matchAll(/(^|[;{]\s*)(--[A-Za-z0-9_-]+)\s*:/gm))
    knownCustomProperties.add(match[2]);

  customPropertyReferences.set(relativePath, new Set([...withoutComments.matchAll(/var\(\s*(--[A-Za-z0-9_-]+)/g)].map((match) => match[1])));
}

for (const [relativePath, references] of customPropertyReferences) {
  for (const reference of references) {
    if (!knownCustomProperties.has(reference))
      failures.push(errorText("tooling.quality.lint_css.issue_09", () => relativePath, () => reference));
  }
}

if (cssFiles.length === 0) {
  failures.push(errorText("tooling.quality.lint_css.issue_10"));
}

if (failures.length > 0) {
  console.error(logText("tooling.quality.lint_css.log_01", () => failures.length));

  for (const failure of failures) {
    console.error(logText("tooling.quality.lint_css.log_02", () => failure));
  }

  process.exit(1);
}

console.log(logText("tooling.quality.lint_css.log_03", () => cssFiles.length));
