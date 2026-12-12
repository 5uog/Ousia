// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

pub(crate) const CURRENCY_CODE_LENGTH: usize = 3;
pub(crate) const MAX_ISO_YEAR: u16 = 9999;

pub(crate) const GREGORIAN_LEAP_YEAR_INTERVAL: u16 = 4;
pub(crate) const GREGORIAN_CENTURY_INTERVAL: u16 = 100;
pub(crate) const GREGORIAN_LEAP_CENTURY_INTERVAL: u16 = 400;
pub(crate) const GREGORIAN_MONTH_LENGTHS: [u8; 12] = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
pub(crate) const FEBRUARY: u8 = 2;
pub(crate) const LEAP_FEBRUARY_LENGTH: u8 = 29;
