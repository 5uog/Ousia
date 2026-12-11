// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

include!(concat!(env!("OUT_DIR"), "/runtime_contract.rs"));

pub(crate) const INVALID_DECIMAL: &str = "invalid_decimal";
pub(crate) const OVERFLOW: &str = "overflow";
pub(crate) const CURRENCY_MISMATCH: &str = "currency_mismatch";
pub(crate) const NON_FINITE: &str = "non_finite";
