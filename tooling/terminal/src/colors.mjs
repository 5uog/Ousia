/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { TERMINAL_OUTPUT } from "../config/presentation.mjs";

const { ansi, colorEnvironment } = TERMINAL_OUTPUT;

/** @param {NodeJS.ProcessEnv} environment @param {boolean} interactive */
export function terminalColors(environment, interactive) {
  if (Object.hasOwn(environment, colorEnvironment.disable)) return false;
  const force = environment[colorEnvironment.force];
  if (force !== undefined) return force !== colorEnvironment.disabled && force !== colorEnvironment.npmDisabled;
  return interactive;
}

/** @param {NodeJS.ProcessEnv} environment @param {boolean} colored @param {number} [depth] */
export function terminalChildEnvironment(environment, colored, depth) {
  const child = { ...environment };

  if (Object.hasOwn(child, colorEnvironment.disable)) delete child[colorEnvironment.force];
  else if (!colored) child[colorEnvironment.force] = colorEnvironment.disabled;
  else child[colorEnvironment.force] ??= colorEnvironment.colorDepth[depth] ?? colorEnvironment.enabled;

  if (!colored) child[colorEnvironment.npm] = colorEnvironment.npmDisabled;
  else if (child[colorEnvironment.npm] === undefined || child[colorEnvironment.npm] === colorEnvironment.npmAuto) child[colorEnvironment.npm] = colorEnvironment.npmEnabled;

  return child;
}

/** @param {string | number} value @param {string | null} status @param {boolean} [enabled] */
export function paintTerminalText(value, status, enabled = true) {
  const color = enabled && status ? ansi[status] : null;
  return color ? `${color}${value}${ansi.reset}` : String(value);
}
