// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

pub const LARGE_DECIMAL: &str = "9007199254740993.10";
pub const SMALL_DECIMAL: &str = "0.20";
pub const EXACT_SUM: &str = "9007199254740993.30";
pub const UNIT_DECIMAL: &str = "1";

pub const HALF_EVEN_CASES: [(&str, &str); 4] =
  [("2.5", "2"), ("3.5", "4"), ("-2.5", "-2"), ("-3.5", "-4")];
pub const INTEGER_SCALE: u32 = 0;
pub const CENT_SCALE: u32 = 2;
pub const OVERFLOW_EXPONENT: i32 = 127;

pub const INVALID_DECIMALS: [&str; 2] = ["1e3", "00.1"];
pub const QUANTITY_INSTRUMENT: &str = "test";
pub const NEGATIVE_QUANTITY: &str = "-1";

pub const LEAP_YEAR: u16 = 2024;
pub const NON_LEAP_YEAR: u16 = 2025;
pub const FEBRUARY: u8 = 2;
pub const LEAP_DAY: u8 = 29;
pub const LEAP_DATE_ISO: &str = "2024-02-29";

pub const JPY: &str = "JPY";
pub const USD: &str = "USD";
