/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { EXPORT_DIGEST } from "../constants/digest.mjs";

import { createHash } from "node:crypto";
import { PRODUCT_NAME } from "../../shared/repository/config/manifest.mjs";
import { DEFAULT_EXCLUDED_DIRECTORY_NAMES, DEFAULT_EXCLUDED_EXTENSIONS, DEFAULT_EXCLUDED_FILE_NAMES, DEFAULT_EXCLUDED_RELATIVE_PREFIXES } from "../../shared/repository/config/exclusions.mjs";
import { DEFAULT_EXPORT_OPTIONS, EXPORT_LAYOUT } from "../config/options.mjs";
import { EXPORT_FORMAT } from "../constants/cli.mjs";
import messages from "../../shared/messages/catalog.cjs";

function languageFor(path) {
  if (path.endsWith(".js") || path.endsWith(".mjs") || path.endsWith(".cjs")) return "js";
  if (path.endsWith(".tsx")) return "tsx";
  if (path.endsWith(".ts") || path.endsWith(".mts") || path.endsWith(".cts")) return "ts";
  if (path.endsWith(".rs")) return "rust";
  if (path.endsWith(".py")) return "python";
  if (path.endsWith(".toml")) return "toml";
  if (path.endsWith(".jsonc")) return "jsonc";
  if (path.endsWith(".svg")) return "xml";
  if (path.endsWith(".html")) return "html";
  if (path.endsWith(".ps1")) return "powershell";
  if (path.endsWith(".json") || path.endsWith(".prettierrc")) return "json";
  if (path.endsWith(".md")) return "md";
  if (path.endsWith(".yml") || path.endsWith(".yaml")) return "yaml";
  if (path.endsWith(".css")) return "css";
  if (path.endsWith(".sql")) return "sql";
  return "text";
}

function fenceForContent(text) {
  const runs = text.match(/`+/gu) || [];
  const longest = runs.reduce((length, run) => Math.max(length, run.length), 0);
  return "`".repeat(Math.max(EXPORT_LAYOUT.minimumFenceLength, longest + 1));
}

export function renderCodeFiles(files, options) {
  const { logText } = messages.forLanguage(options.language);
  const blocks = [];

  for (const file of files) {
    blocks.push(`\`FILE: ${file.relativePath}\``);

    if (file.binary) {
      blocks.push("");
      blocks.push(logText("tooling.export.binary", file.sizeBytes));
      blocks.push("");
      continue;
    }

    if (options.maxBytes !== DEFAULT_EXPORT_OPTIONS.maxBytes && file.sizeBytes > Number(options.maxBytes)) {
      blocks.push("");
      blocks.push(logText("tooling.export.oversize", file.sizeBytes, options.maxBytes));
      blocks.push("");
      continue;
    }

    const text = file.text;
    const fence = fenceForContent(text);
    blocks.push(`${fence}${languageFor(file.relativePath)}`);
    blocks.push(text.endsWith("\n") ? text.slice(0, -1) : text);
    blocks.push(fence);
    if (!text.endsWith("\n")) blocks.push("<!-- ousia-export: final-newline=false -->");

    const bytes = Buffer.from(text, "utf8");
    blocks.push(`<!-- ousia-export: bytes=${bytes.length}; sha256=${createHash(EXPORT_DIGEST.algorithm).update(bytes).digest(EXPORT_DIGEST.encoding)} -->`);
    blocks.push("");
  }

  return blocks.join("\n");
}

function insertPath(root, parts) {
  let cursor = root;

  for (const part of parts) {
    if (!cursor.children.has(part)) {
      cursor.children.set(part, { name: part, children: new Map(), file: false });
    }

    cursor = cursor.children.get(part);
  }

  cursor.file = true;
}

function renderNode(node, prefix = "") {
  const entries = [...node.children.values()].sort((first, second) => {
    const firstDir = first.children.size > 0;
    const secondDir = second.children.size > 0;

    if (firstDir && !secondDir) return -1;
    if (!firstDir && secondDir) return 1;
    return first.name.localeCompare(second.name);
  });

  const lines = [];

  entries.forEach((entry, index) => {
    const last = index === entries.length - 1;
    const connector = last ? "└── " : "├── ";
    const childPrefix = `${prefix}${last ? EXPORT_LAYOUT.treeBlankPrefix : EXPORT_LAYOUT.treeBranchPrefix}`;

    lines.push(`${prefix}${connector}${entry.name}${entry.children.size > 0 ? "/" : ""}`);
    lines.push(...renderNode(entry, childPrefix));
  });

  return lines;
}

export function renderTree(files, targetDirectory) {
  const root = { name: targetDirectory, children: new Map(), file: false };

  for (const file of files) {
    insertPath(root, file.relativePath.split("/"));
  }

  return [`${targetDirectory}/`, ...renderNode(root)].join("\n");
}

function formatValues(values, logText) {
  return values.length === 0 ? logText("tooling.export.none") : values.join(", ");
}

function formatAdditionalExcludeRules(options, logText) {
  const rules = options.excludeRules || [];
  if (rules.length === 0) return logText("tooling.export.none");
  return rules.map((rule) => rule.raw).join(", ");
}

export function renderDirectoryMarkdown({ target, files, options }) {
  const { logText } = messages.forLanguage(options.language);
  const sections = [logText("tooling.export.title", PRODUCT_NAME), "", logText("tooling.export.directory", target.directory), logText("tooling.export.total", files.length), logText("tooling.export.format", options.format), logText("tooling.export.limit", options.maxBytes), logText("tooling.export.hidden", options.includeHidden), logText("tooling.export.excluded_dirs", formatValues(DEFAULT_EXCLUDED_DIRECTORY_NAMES, logText)), logText("tooling.export.excluded_files", formatValues(DEFAULT_EXCLUDED_FILE_NAMES, logText)), logText("tooling.export.excluded_ext", formatValues(DEFAULT_EXCLUDED_EXTENSIONS, logText)), logText("tooling.export.excluded_paths", formatValues(DEFAULT_EXCLUDED_RELATIVE_PREFIXES, logText)), logText("tooling.export.additional_rules", formatAdditionalExcludeRules(options, logText)), ""];

  if (options.format === EXPORT_FORMAT.tree || options.format === EXPORT_FORMAT.both) {
    sections.push(logText("tooling.export.tree"), "", "```text", renderTree(files, target.directory), "```", "");
  }

  if (options.format === EXPORT_FORMAT.code || options.format === EXPORT_FORMAT.both) {
    sections.push(logText("tooling.export.files"), "", renderCodeFiles(files, options));
  }

  return sections.join("\n").replace(/\n+$/u, "\n");
}
