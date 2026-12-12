/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const pythonFormatCases = {
  setup: {
    original: /** @type {const} */ ("def sample(flag):\n    value = 'first'\n\n    if flag:\n        return value\n\n    return 'second'\n"),

    canonical: /** @type {const} */ ("def sample(flag):\n  value = 'first'\n\n  if flag:\n    return value\n\n  return 'second'\n"),

    joinSecond: "ousia-python-format-",

    dependency: /** @type {const} */ ("@astral-sh/ruff-wasm-nodejs"),

    sample: "tooling/repository/config",
    sampleSrc: "tooling/repository/src",
    sampleMessages: "tooling/messages",

    joinSecondNodeModules: "node_modules"
  },

  pythonFormatInvalid: { format: "if :\n" },

  pythonFormatLint: {
    expectedCheck: () => [],
    check: "import os\n",
    check2: "if :\n"
  },

  pythonFormatCommands: {
    joinSecond: "first.py",
    joinSecondSecondPy: "second.py",
    format: "check",
    writeFileSyncSecond: "if :\n",
    writeFileSyncSecond2: "import os\n",
    expectedStderr: () => /F401/u
  }
};
