/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import ts from "typescript";

export const K = ts.SyntaxKind;
export const listOwners = new Set([K.ArrayLiteralExpression, K.ArrayBindingPattern, K.ObjectLiteralExpression, K.ObjectBindingPattern, K.NamedImports, K.NamedExports, K.CallExpression, K.NewExpression, K.FunctionDeclaration, K.FunctionExpression, K.ArrowFunction, K.MethodDeclaration, K.MethodSignature, K.Constructor, K.GetAccessor, K.SetAccessor, K.FunctionType, K.ConstructorType, K.CallSignature, K.ConstructSignature, K.TypeReference, K.TupleType, K.TypeAliasDeclaration, K.InterfaceDeclaration, K.ClassDeclaration, K.ClassExpression]);
export const expressionOwners = new Set([K.ParenthesizedExpression, K.BinaryExpression, K.ConditionalExpression, K.PropertyAccessExpression, K.ElementAccessExpression, K.AsExpression, K.SatisfiesExpression, K.UnionType, K.IntersectionType, K.VariableDeclaration, K.ArrowFunction, K.ImportDeclaration, K.ExportDeclaration, K.JsxExpression]);

export const opening = new Map([
  [K.OpenParenToken, K.CloseParenToken],
  [K.OpenBracketToken, K.CloseBracketToken],
  [K.OpenBraceToken, K.CloseBraceToken],
  [K.LessThanToken, K.GreaterThanToken]
]);

export const blockOwners = new Set([K.Block, K.ModuleBlock, K.ClassDeclaration, K.ClassExpression, K.InterfaceDeclaration, K.TypeLiteral, K.EnumDeclaration, K.CaseBlock]);
export const collectionKinds = new Set([K.ArrayLiteralExpression, K.ObjectLiteralExpression, K.ArrayBindingPattern, K.ObjectBindingPattern]);
export const compositeKinds = new Set([...collectionKinds, K.FunctionExpression, K.ArrowFunction, K.ClassExpression, K.MethodDeclaration, K.GetAccessor, K.SetAccessor]);
export const tightLeft = new Set([K.OpenParenToken, K.OpenBracketToken, K.DotToken, K.QuestionDotToken, K.LessThanToken]);
export const tightRight = new Set([K.CloseParenToken, K.CloseBracketToken, K.CommaToken, K.SemicolonToken, K.DotToken, K.QuestionDotToken, K.GreaterThanToken]);
