/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const ANALYSIS = Object.freeze({
  version: 3,
  legacyCaptureContracts: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  traceAnalysis: "trace-analysis.json",
  traceHistory: "trace-history.ndjson",
  comparison: "comparison.json",
  difference: "difference.png",
  percentileTailMinimum: 10,
  percentiles: [0.95, 0.99, 0.999],
  framePattern: /frame|surface|renderpass|render.pass|swap|present|raster|damage|invalidate|paint|filter|backdrop|texture|resource|allocat|memory|draw|commit|layout|style|react|resize|viewport/i,
  identifierPattern: /^(?:frame_?token|frame_?id|frame_?sink_?id|local_?surface_?id|surface_?id|render_?pass_?id|resource_?id|mailbox|sequence_?number|trace_?id)$/i,
  nativeMetrics: ["FrameTime", "DisplayedTime", "DisplayLatency", "GPUTime", "GPUBusy", "GPUWait", "MsBetweenDisplayChange", "MsUntilDisplayed", "MsRenderPresentLatency", "MsBetweenPresents", "MsGPUActive"],
  colorChunks: ["iCCP", "sRGB", "gAMA", "cHRM", "cICP", "mDCv", "cLLi"],
  differenceChannels: 4
});
