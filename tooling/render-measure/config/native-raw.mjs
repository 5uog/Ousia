/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const RAW_NATIVE = Object.freeze({
  directory: "raw-native",
  environment: "environment.json",
  finished: "process-exit.json",
  mergeTimeoutMs: 180000,
  stopTimeoutMs: 30000,
  wprProfile: "gpu",
  wprOutput: "gpu.etl",
  metalTemplate: "Metal System Trace",
  metalOutput: "metal.trace",
  linuxOutput: "kernel.perfetto-trace",
  linuxConfig: "kernel.pbtxt",
  linuxBufferKb: 65536,
  linuxEvents: ["/sys/kernel/tracing/available_events", "/sys/kernel/debug/tracing/available_events"],
  linuxEventPattern: /^(?:drm|dma_fence|gpu_scheduler|amdgpu|i915|xe|nouveau|msm):[a-zA-Z0-9_]+$/u,
  prefix: "ousia-render-"
});
