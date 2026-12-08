// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

#[cfg(windows)]
mod config;
#[cfg(windows)]
mod windows;

#[cfg(windows)]
fn main() -> std::process::ExitCode {
  windows::run()
}

#[cfg(not(windows))]
fn main() -> std::process::ExitCode {
  std::process::ExitCode::FAILURE
}
