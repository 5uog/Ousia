/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../shared/messages/cli-language.mjs";

import { readFileSync, writeFileSync } from "node:fs";
import { TextDecoder } from "node:util";
import { TEXT_ENCODING } from "../../../../shared/project/config/format/text.mjs";
import { collectFiles, relativeToProject } from "../../../../shared/project/filesystem/files.mjs";
import { parseJsonSource, tokenizeJson } from "../../json-source.mjs";
import { LOCK_PATH } from "../../../../shared/project/config/paths.mjs";
import messages from "../../../../shared/messages/catalog.cjs";

const decoder = new TextDecoder(TEXT_ENCODING.name, TEXT_ENCODING.lossless);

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
  const jsonc = relative.endsWith(".jsonc");
  const { tokens, root } = parseJsonSource(text, jsonc);

  // Preserve authored JSONC and npm-owned lockfile layouts after validating their keys.
  if (jsonc || relative === LOCK_PATH) return text;

  const result = `${render(root)}\n`;

  JSON.parse(result);
  if (JSON.stringify(tokenizeJson(result)) !== JSON.stringify(tokens)) throw new Error(messages.errorText("tooling.format.json.syntax", relative));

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
