/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../messages/src/cli-language.mjs";

import { readFileSync, writeFileSync } from "node:fs";
import { TextDecoder } from "node:util";
import { collectFiles, relativeToProject } from "../../src/files.mjs";
import { LOCK_PATH } from "../../config/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";

const tokenPattern = /"(?:[^"\\]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{},:]|\[|\]|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|[\t\r\n ]+/gyu;
const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

function tokenize(text) {
  const tokens = [];
  let offset = 0;

  while (offset < text.length) {
    tokenPattern.lastIndex = offset;
    const match = tokenPattern.exec(text);
    if (!match) throw new SyntaxError(messages.errorText("tooling.format.json.token", offset));
    offset = tokenPattern.lastIndex;
    if (!/^[\t\r\n ]/u.test(match[0])) tokens.push(match[0]);
  }

  return tokens;
}

function comment(token) {
  return token.startsWith("//") || token.startsWith("/*");
}

function validateJsonc(tokens) {
  const significant = tokens.filter((token) => !comment(token));
  const normalized = significant.filter((token, index) => token !== "," || !["}", "]"].includes(significant[index + 1]) || !index || ["{", "[", ",", ":"].includes(significant[index - 1]));
  JSON.parse(normalized.join(" "));
}

function parse(tokens) {
  let index = 0;

  function value() {
    const token = tokens[index++];
    if (token !== "{" && token !== "[") return { kind: "scalar", token };

    const object = token === "{";
    const close = object ? "}" : "]";
    const entries = [];

    while (tokens[index] !== close) {
      const key = object ? tokens[index++] : null;
      if (object) index++;
      entries.push({ key, value: value() });
      if (tokens[index] === ",") index++;
    }

    index++;
    return { kind: object ? "object" : "array", entries };
  }

  return value();
}

function scalarEntries(node) {
  return node.entries.every((entry) => entry.value.kind === "scalar");
}

function render(node, depth = 0, arrayMember = false) {
  if (node.kind === "scalar") return node.token;

  const object = node.kind === "object";
  const open = object ? "{" : "[";
  const close = object ? "}" : "]";

  if (!node.entries.length) return open + close;

  const indent = "  ".repeat(depth);
  const childIndent = `${indent}  `;
  const items = node.entries.map((entry) => `${object ? `${entry.key}: ` : ""}${render(entry.value, depth + 1, !object)}`);

  // Property maps remain vertical; scalar arrays and flat records in arrays are inline.
  if (scalarEntries(node) && (!object || arrayMember)) return object ? `{ ${items.join(", ")} }` : `[${items.join(", ")}]`;

  return `${open}\n${items.map((item) => `${childIndent}${item}`).join(",\n")}\n${indent}${close}`;
}

function format(text, relative) {
  const tokens = tokenize(text);

  if (relative.endsWith(".jsonc")) {
    // JSONC is an authored, comment-bearing configuration format.
    validateJsonc(tokens);
    return text;
  }

  JSON.parse(text);

  // npm owns the generated lockfile layout.
  if (relative === LOCK_PATH) return text;

  const result = `${render(parse(tokens))}\n`;

  JSON.parse(result);
  if (JSON.stringify(tokenize(result)) !== JSON.stringify(tokens)) throw new Error(messages.errorText("tooling.format.json.syntax", relative));

  return result;
}

const check = process.argv[2] === "check";
const changes = [];
const files = collectFiles(["."], (name) => /\.jsonc?$/u.test(name) || relativeToProject(name) === ".prettierrc");

for (const file of files) {
  const relative = relativeToProject(file);
  const original = decoder.decode(readFileSync(file));
  let formatted;

  try {
    formatted = format(original, relative);
  } catch (error) {
    throw new Error(messages.errorText("tooling.format.json.invalid", relative, String(error)), { cause: error });
  }

  if (original !== formatted) changes.push({ file, relative, formatted });
}

for (const { file, relative, formatted } of changes) {
  if (check) console.error(messages.errorText("tooling.format.json.layout", relative));
  else {
    writeFileSync(file, formatted, "utf8");
    console.log(messages.logText("tooling.format.rewritten", relative));
  }
}

if (check) {
  if (changes.length) process.exitCode = 1;
} else console.log(messages.logText("tooling.format.completed", files.length, changes.length));
