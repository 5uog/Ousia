// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

#[path = "../../build/runtime_contract.rs"]
mod runtime_contract;

fn main() {
  runtime_contract::generate(&["../../../src/config/runtime/data/limits.json"], &[("MAX_SCALE", "maximumScale", "u32")]);
  runtime_contract::generate_error_codes(&["INVALID_DECIMAL", "OVERFLOW", "CURRENCY_MISMATCH", "NON_FINITE"]);
}
