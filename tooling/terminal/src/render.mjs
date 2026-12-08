/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { writeSync } from "node:fs";
import { StringDecoder } from "node:string_decoder";
import { stripVTControlCharacters } from "node:util";
import { TERMINAL_OUTPUT } from "../config/presentation.mjs";
import { paintTerminalText } from "./colors.mjs";
import { classifyCatalogueLine, classifyExternalLine } from "./classify.mjs";

const { ansiEscape, sgrSuffixPattern, encoding, lineBreak } = TERMINAL_OUTPUT;

/** @param {string} value */
function splitSgr(value) {
  const segments = [];
  let boundary = 0;

  for (const match of value.matchAll(sgrSuffixPattern)) {
    if (match.index === undefined) continue;
    const start = match.index - ansiEscape.length;

    if (start < boundary || value.slice(start, match.index) !== ansiEscape) continue;

    const end = match.index + match[0].length;
    segments.push(value.slice(boundary, start), value.slice(start, end));
    boundary = end;
  }

  segments.push(value.slice(boundary));
  return segments;
}

/** @param {(text: string) => void} output @param {(text: string) => void} diagnostic @param {{output: boolean, diagnostic: boolean}} colors */
export function createTerminalRenderer(output, diagnostic, colors) {
  let hasOutput = false;
  let pendingBoundary = false;

  /** @param {string} value @param {boolean} isDiagnostic */
  function line(value, isDiagnostic) {
    const text = stripVTControlCharacters(value);
    const write = isDiagnostic ? diagnostic : output;
    const colored = isDiagnostic ? colors.diagnostic : colors.output;
    const segments = colored ? splitSgr(value) : [text];

    if (!text.trim()) {
      // A style change on an empty line still belongs to the upstream output stream.
      if (segments.length > 1) write(segments.filter((_, index) => index % 2).join(""));
      pendingBoundary = hasOutput;
      return;
    }

    let content = text;
    if (colored) {
      const owned = classifyCatalogueLine(text);

      if (segments.length > 1 && !owned) {
        content = segments.map((segment, index) => index % 2 ? segment : stripVTControlCharacters(segment)).join("");
      } else {
        const status = owned ?? classifyExternalLine(text, isDiagnostic);
        if (status) content = paintTerminalText(text, status);
      }
    }

    if (pendingBoundary) write(lineBreak);
    write(`${content}${lineBreak}`);

    hasOutput = true;
    pendingBoundary = false;
  }

  /** @param {boolean} isDiagnostic */
  function stream(isDiagnostic) {
    const decoder = new StringDecoder(encoding);
    let remainder = "";

    /** @param {string} text @param {boolean} [complete] */
    function consume(text, complete = false) {
      const value = remainder + text;
      // Keep a terminal CR until the next chunk determines whether it belongs to CRLF.
      const end = !complete && value.endsWith("\r") ? value.length - 1 : value.length;
      const parts = value.slice(0, end).split(/\r\n|\r|\n/u);
      remainder = parts.pop() + value.slice(end);

      for (const part of parts) line(part, isDiagnostic);
      if (complete && remainder) line(remainder, isDiagnostic);
      if (complete) remainder = "";
    }

    return {
      /** @param {Buffer} chunk */
      write: (chunk) => consume(decoder.write(chunk)),
      end: () => consume(decoder.end(), true)
    };
  }

  return { stream, line };
}

/** @param {number | undefined} [descriptor] */
export function sectionBoundary(descriptor) {
  if (descriptor === undefined) process.stdout.write(lineBreak);
  else writeSync(descriptor, lineBreak);
}
