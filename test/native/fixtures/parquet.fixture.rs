// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

pub const AMOUNT_FIELD: &str = "amount";
pub const DAY_FIELD: &str = "day";
pub const AMOUNT_COLUMN: usize = 0;
pub const DAY_COLUMN: usize = 1;
pub const PRECISION: u8 = 12;
pub const SCALE: i8 = 2;
pub const AMOUNTS: [Option<i128>; 3] = [Some(12345), None, Some(-100)];
pub const DAYS: [Option<i32>; 3] = [Some(0), Some(1), None];
