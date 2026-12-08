/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { CAPTURE, CDP } from "../../config/contract.mjs";
import { PERFETTO } from "../../config/perfetto.mjs";
import { encodeField } from "./protobuf.mjs";

/** @param {number} sizeKb */
function bufferConfig(sizeKb) {
  const fields = PERFETTO.field.buffer;
  return Buffer.concat([encodeField(fields.sizeKb, sizeKb), encodeField(fields.fillPolicy, PERFETTO.discard)]);
}

/** @param {string} name @param {number} targetBuffer @param {string} [traceConfig] */
function dataSource(name, targetBuffer, traceConfig) {
  const fields = PERFETTO.field.sourceConfig, chrome = PERFETTO.field.chromeConfig;
  const configuration = [];
  if (traceConfig !== undefined) configuration.push(encodeField(chrome.traceConfig, traceConfig));
  configuration.push(encodeField(chrome.convertToLegacyJson, Number(true)));

  const source = Buffer.concat([encodeField(fields.name, name), encodeField(fields.targetBuffer, targetBuffer), encodeField(fields.chromeConfig, Buffer.concat(configuration))]);
  return encodeField(PERFETTO.field.dataSource.config, source);
}

/** @param {string[]} categories @param {number} bufferKb @param {NodeJS.Platform} [platform] */
export function perfettoTraceConfig(categories, bufferKb, platform = process.platform) {
  const { field, source, bufferIndex } = PERFETTO;
  const memory = categories.includes(CDP.memoryCategory);
  const legacyConfig = { record_mode: PERFETTO.recordMode, included_categories: categories, excluded_categories: CDP.traceExcludedCategories };
  const memoryConfig = {
    memory_dump_config: {
      triggers: [
        { mode: CDP.memoryDumpMode, periodic_interval_ms: CAPTURE.sampleMs }
      ]
    }
  };
  const traceConfig = JSON.stringify(memory ? { ...legacyConfig, ...memoryConfig } : legacyConfig);
  // Chromium's CDP handler converts the legacy trace-event source to track_event
  // using TraceConfig::ToPerfettoTrackEventConfigRaw, preserving category semantics.
  const sources = [dataSource(source.events, bufferIndex.events, traceConfig), dataSource(source.metadata, bufferIndex.metadata)];
  if (memory) sources.push(dataSource(source.memory, bufferIndex.events, traceConfig), dataSource(source.heap, bufferIndex.events, traceConfig));

  const primaryClock = PERFETTO.monotonicPlatforms.includes(platform) ? PERFETTO.clock.monotonic : PERFETTO.clock.boottime;
  const config = [encodeField(field.trace.buffers, bufferConfig(bufferKb)), encodeField(field.trace.buffers, bufferConfig(PERFETTO.metadataBufferKb)), ...sources.map((entry) => encodeField(field.trace.dataSources, entry))];
  if (bufferKb === CAPTURE.detailedTraceBufferKb) config.push(encodeField(field.trace.flushPeriodMs, PERFETTO.detailedFlushMs));

  config.push(encodeField(field.trace.builtinSources, encodeField(field.builtin.primaryClock, primaryClock)), encodeField(field.trace.incrementalState, encodeField(field.incremental.clearPeriodMs, PERFETTO.incrementalStateClearMs)));
  return Buffer.concat(config).toString("base64");
}
