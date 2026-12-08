/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

// Field numbers follow Perfetto at Chromium 152.0.7977.167's pinned DEPS revision
// 9c7ce42050379be8c24a270f395e00c7347965cb (trace_config.proto, data_source_config.proto, chrome_config.proto).
export const PERFETTO = Object.freeze({
  backend: "chrome",
  metadataBufferKb: 32 * 1024,
  detailedFlushMs: 250,
  incrementalStateClearMs: 500,
  bufferIndex: { events: 0, metadata: 1 },
  source: { events: "org.chromium.trace_event", metadata: "org.chromium.trace_metadata2", memory: "org.chromium.memory_instrumentation", heap: "org.chromium.native_heap_profiler" },
  clock: { monotonic: 3, boottime: 6 },
  monotonicPlatforms: ["linux", "android", "fuchsia"],
  field: {
    trace: { buffers: 1, dataSources: 2, flushPeriodMs: 13, builtinSources: 20, incrementalState: 21 },
    buffer: { sizeKb: 1, fillPolicy: 4 },
    dataSource: { config: 1 },
    sourceConfig: { name: 1, targetBuffer: 2, chromeConfig: 101 },
    chromeConfig: { traceConfig: 1, convertToLegacyJson: 3 },
    builtin: { primaryClock: 5 },
    incremental: { clearPeriodMs: 1 }
  },
  discard: 2,
  recordMode: "record-until-full"
});

export const PROTOBUF = Object.freeze({
  wire: { varint: 0, bytes: 2 },
  fieldShift: 3,
  payloadBits: 7,
  continuationBit: 128,
  payloadMask: 127
});
