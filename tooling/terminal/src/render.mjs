/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { writeSync } from "node:fs";
import { StringDecoder } from "node:string_decoder";
import { stripVTControlCharacters } from "node:util";
import { TERMINAL_OUTPUT } from "../config/presentation.mjs";
import { classifyLine } from "./classify.mjs";

const { ansi, encoding, lineBreak, colorEnvironment } = TERMINAL_OUTPUT;

/** @param {NodeJS.ProcessEnv} environment @param {boolean} interactive */
export function terminalColors(environment, interactive) {
  if (Object.hasOwn(environment, colorEnvironment.disable)) return false;
  const force = environment[colorEnvironment.force];
  if (force !== undefined) return force !== "0" && force !== "false";
  return interactive;
}

/** @param {(text: string) => void} output @param {(text: string) => void} diagnostic @param {{output: boolean, diagnostic: boolean}} colors */
export function createTerminalRenderer(output, diagnostic, colors) {
  let hasOutput = false;
  let pendingBoundary = false;

  /** @param {string} value @param {boolean} isDiagnostic */
  function line(value, isDiagnostic) {
    const text = stripVTControlCharacters(value);
    if (!text.trim()) {
      pendingBoundary = hasOutput;
      return;
    }

    const write = isDiagnostic ? diagnostic : output;
    const status = classifyLine(text, isDiagnostic);
    const colored = isDiagnostic ? colors.diagnostic : colors.output;
    const color = colored && status ? ansi[status] : null;

    if (pendingBoundary) write(lineBreak);
    write(`${color ? `${color}${text}${ansi.reset}` : text}${lineBreak}`);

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
