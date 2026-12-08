/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import ts from "typescript";

export const COMPILATION_FIXTURE = Object.freeze({ scope: "test-compile", sourcePattern: /\.(?:ts|json)$/u });
export const compilerOptions = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true };
