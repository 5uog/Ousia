/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

const bytesPerMiB = 1024 * 1024;
const maximumMiB = 64;
const maximumBytes = maximumMiB * bytesPerMiB;

export const WINDOWS_ETW = Object.freeze({
  provider: "Windows ETW GPU and presentation",
  command: "logman.exe",
  systemRootEnvironment: "SystemRoot",
  systemDirectory: "System32",
  output: "gpu.etl",
  providerList: "providers.txt",
  maximumMiB,
  maximumBytes,
  workingReserveBytes: maximumBytes * 2,
  bufferKb: 64,
  minimumBuffers: 16,
  maximumBuffers: 128,
  format: "bin",
  clock: "perf",
  providers: [
    { name: "Microsoft-Windows-DxgKrnl", keywordMask: "0x0800c0c1", level: "0x5" },
    { name: "Microsoft-Windows-DXGI", keywordMask: "0x3", level: "0x5" },
    { name: "Microsoft-Windows-Dwm-Core", keywordMask: "0x81", level: "0x5" },
    { name: "Microsoft-Windows-Win32k", keywordMask: "0x1000", level: "0x5" }
  ],
  commands: { create: "create", trace: "trace", query: "query", stop: "stop" },
  flags: { direct: "-ets", output: "-o", format: "-f", maximum: "-max", buffer: "-bs", buffers: "-nb", clock: "-ct", providers: "-pf" },
  logs: { start: "start", afterStart: "after-start", beforeStop: "before-stop", stop: "stop", afterStop: "after-stop" }
});
