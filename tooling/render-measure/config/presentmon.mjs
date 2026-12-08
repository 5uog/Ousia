/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const PRESENTMON = Object.freeze({
  settings: "presentmon.json",
  sessionPrefix: "ousia-",
  csvSuffix: ".csv",
  stderrSuffix: ".stderr.txt",
  qpcProbe: "[Diagnostics.Stopwatch]::GetTimestamp(); [Diagnostics.Stopwatch]::Frequency",
  csvColumns: {
    pid: "ProcessID",
    swapChain: "SwapChainAddress",
    qpc: "CPUStartQPC",
    clocks: ["CPUStartQPC", "QPCTime", "TimeInQPC"]
  },
  settingsVersion: 1,
  option: "--presentmon",
  skipOption: "--without-presentmon",
  executablePattern: /^PresentMon(?:-\d+(?:\.\d+)+(?:-[a-z0-9]+)*)?\.exe$/iu,
  executableExtension: ".exe",
  versionPattern: /\bPresentMon\s+(\d+(?:\.\d+)+)/iu,
  helpOption: "--help",
  optionPattern: /--[a-z][a-z0-9_]*/gu,
  consoleDirectory: ["Intel", "PresentMon", "PresentMonConsoleApplication"],
  toolsDirectory: ["Tools", "PresentMon"],
  managedDirectory: ["tools", "PresentMon"],
  releaseUrl: "https://github.com/GameTechDev/PresentMon/releases",
  flags: Object.freeze({ processId: "--process_id", sessionName: "--session_name", outputStdout: "--output_stdout", qpcTime: "--qpc_time", noTrackInput: "--no_track_input", noConsoleStats: "--no_console_stats", timed: "--timed", terminateAfterTimed: "--terminate_after_timed", terminateExistingSession: "--terminate_existing_session" })
});
