/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

"use strict";

const { currentLanguage } = require("../config/language.cjs");

function freezeCatalog(entries) {
  return Object.freeze(Object.fromEntries(Object.entries(entries).map(([key, fragments]) => [key, Object.freeze(fragments)])));
}

function formatMessage(catalog, key, values) {
  const fragments = Object.hasOwn(catalog, key) ? catalog[key] : undefined;
  if (!fragments) throw new RangeError(formatMessage(CATALOGS[currentLanguage()].ERROR_TEXT, "unknownDiagnostic", [key]));

  let result = fragments[0];

  for (let index = 1; index < fragments.length; index += 1) {
    result += String(typeof values[index - 1] === "function" ? values[index - 1]() : values[index - 1]);
    result += fragments[index];
  }

  return result;
}

function createMessageCatalog({ errors, logs }) {
  const ERROR_TEXT = freezeCatalog(errors);
  const LOG_TEXT = freezeCatalog(logs);

  return {
    ERROR_TEXT,
    LOG_TEXT,
    errorText: (key, ...values) => formatMessage(ERROR_TEXT, key, values),
    logText: (key, ...values) => formatMessage(LOG_TEXT, key, values)
  };
}

const CATALOGS = Object.freeze({ en: createMessageCatalog({ errors: require("../data/errors-en.json"), logs: require("../data/logs-en.json") }), ja: createMessageCatalog({ errors: require("../data/errors-ja.json"), logs: require("../data/logs-ja.json") }) });

function freezeHelpMessages(messages) {
  return Object.freeze({ title: messages.title, labels: Object.freeze({ ...messages.labels }), usage: Object.freeze([...messages.usage]), targetDescriptions: Object.freeze({ ...messages.targetDescriptions }), options: Object.freeze([...messages.options]), examples: Object.freeze([...messages.examples]) });
}

const HELP_MESSAGES = Object.freeze({ en: freezeHelpMessages(require("../data/help-en.json")), ja: freezeHelpMessages(require("../data/help-ja.json")) });

function formatExportDiagnostic(code, values = [], language = currentLanguage()) {
  const catalog = forLanguage(language);
  if (Object.hasOwn(catalog.ERROR_TEXT, code)) return catalog.errorText(code, ...values);
  if (Object.hasOwn(catalog.LOG_TEXT, code)) return catalog.logText(code, ...values);
  throw new RangeError(catalog.errorText("unknownDiagnostic", String(code)));
}

function helpMessagesFor(language, targetList, productName) {
  const messages = HELP_MESSAGES[Object.hasOwn(HELP_MESSAGES, language) ? language : currentLanguage()];
  return Object.freeze({ ...messages, title: messages.title.replace("__PRODUCT_NAME__", productName), options: Object.freeze(messages.options.map((value) => value.replace("__TARGET_LIST__", targetList))) });
}

function forLanguage(language = currentLanguage()) {
  return CATALOGS[Object.hasOwn(CATALOGS, language) ? language : currentLanguage()];
}

function errorText(key, ...values) {
  return CATALOGS[currentLanguage()].errorText(key, ...values);
}

function logText(key, ...values) {
  return CATALOGS[currentLanguage()].logText(key, ...values);
}

module.exports = { errorText, logText, forLanguage, formatExportDiagnostic, helpMessagesFor };
