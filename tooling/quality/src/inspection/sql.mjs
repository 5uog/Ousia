/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import ts from "typescript";
import { SQL_LITERAL_PATTERN, SQL_TRANSACTION_COMMAND_PATTERN, SQL_EXECUTION_METHODS } from "../../config/architecture.mjs";

/** @param {ts.Node} node */
function sqlExecutionArgument(node) {
  const parent = node.parent;
  return ts.isCallExpression(parent) && parent.arguments[0] === node && ts.isPropertyAccessExpression(parent.expression) && SQL_EXECUTION_METHODS.includes(parent.expression.name.text);
}

/** @param {ts.SourceFile} source @param {boolean} testSource */
export function containsEmbeddedSql(source, testSource) {
  function inspect(node) {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node)) {
      const transactionCommand = SQL_TRANSACTION_COMMAND_PATTERN.test(node.text);
      if (transactionCommand && testSource) {
        if (sqlExecutionArgument(node)) return true;
      } else if (SQL_LITERAL_PATTERN.test(node.text)) return true;
    }

    return ts.forEachChild(node, inspect);
  }

  return Boolean(inspect(source));
}
