// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

include!(concat!(env!("OUT_DIR"), "/error_codes.rs"));

pub(crate) const DECIMAL_RADIX: u32 = 10;
pub(crate) const PERCENT_SCALE: u32 = 2;
pub(crate) const SIGNED_COEFFICIENT_MAGNITUDE_BITS: u32 = i128::BITS - 1;
