/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { tokenPattern } from "./config/format/json.mjs";
import messages from "../../shared/messages/catalog.cjs";

export function tokenizeJson(text) {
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

function normalizeJsonc(tokens) {
  const significant = tokens.filter((token) => !comment(token));
  const normalized = significant.filter((token, index) => token !== "," || !["}", "]"].includes(significant[index + 1]) || !index || ["{", "[", ",", ":"].includes(significant[index - 1]));
  JSON.parse(normalized.join(" "));
  return normalized;
}

function parse(tokens) {
  let index = 0;

  function value() {
    const token = tokens[index++];
    if (token !== "{" && token !== "[") return { kind: "scalar", token };

    const object = token === "{";
    const close = object ? "}" : "]";
    const entries = [];
    const keys = new Set();

    while (tokens[index] !== close) {
      const key = object ? tokens[index++] : null;
      if (object) {
        const name = JSON.parse(key);
        if (keys.has(name)) throw new SyntaxError(messages.errorText("tooling.format.json.duplicate_key", name));
        keys.add(name);
        index++;
      }
      entries.push({ key, value: value() });
      if (tokens[index] === ",") index++;
    }

    index++;
    return { kind: object ? "object" : "array", entries };
  }

  return value();
}

/** @param {string} text @param {boolean} [jsonc] */
export function parseJsonSource(text, jsonc = false) {
  const tokens = tokenizeJson(text);
  const significant = jsonc ? normalizeJsonc(tokens) : tokens;
  if (!jsonc) JSON.parse(text);

  return { tokens, root: parse(significant) };
}
