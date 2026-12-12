// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

pub(crate) const INVALID_DECIMAL: &str = "invalid_decimal";
pub(crate) const OVERFLOW: &str = "overflow";
pub(crate) const CURRENCY_MISMATCH: &str = "currency_mismatch";
pub(crate) const NON_FINITE: &str = "non_finite";

pub(crate) const DECIMAL_RADIX: u32 = 10;
pub(crate) const PERCENT_SCALE: u32 = 2;
pub(crate) const SIGNED_COEFFICIENT_MAGNITUDE_BITS: u32 = i128::BITS - 1;
