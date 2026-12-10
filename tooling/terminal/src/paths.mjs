/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

/** @param {string} root */
export function createPathPrefixProjection(root) {
  const directory = resolve(root);
  const prefix = directory.endsWith(sep) ? directory : `${directory}${sep}`;
  const variants = new Set([prefix, prefix.split(sep).join("/"), pathToFileURL(prefix).href]);
  const escaped = [...variants].map((value) => value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"));
  // A path must start at a token boundary; an embedded URL or another directory is not a checkout path.
  const pattern = new RegExp(`(^|[\\s(\\["'\u0060=,])(${escaped.join("|")})(?=([^\\s"'\u0060)\\]]+))`, sep === "\\" ? "giu" : "gu");

  /** @param {string} text */
  return (text) => {
    const ranges = [];

    for (const match of text.matchAll(pattern)) {
      const [, boundary, rootPrefix, suffix] = match;

      if (suffix.split(/[/\\]/u).includes("..") || (rootPrefix.startsWith("file:") && suffix.includes("%"))) continue;

      const start = match.index + boundary.length;
      ranges.push({ start, end: start + rootPrefix.length });
    }

    return ranges;
  };
}

/** @param {string} text @param {readonly {start: number, end: number}[]} ranges @param {number} [offset] */
export function removePathPrefixes(text, ranges, offset = 0) {
  let result = "";
  let position = 0;

  for (const { start, end } of ranges) {
    const left = Math.max(0, start - offset);
    const right = Math.min(text.length, end - offset);

    if (left >= right) continue;

    result += text.slice(position, left);
    position = right;
  }

  return result + text.slice(position);
}
