// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

pub use super::runtime_contract::{MAX_FRAME, VERSION};
pub const ADD: &str = "add";
pub const MULTIPLY: &str = "multiply";
pub const HALF_EVEN: &str = "half_even";
pub const TOWARD_ZERO: &str = "toward_zero";
pub const FLOOR: &str = "floor";
pub const CEILING: &str = "ceiling";
pub const REFERENCE_QUANTITY_INSTRUMENT: &str = "reference";
pub const PROJECTION: &str = "projection";
pub const REFERENCE: &str = "reference";
pub const MONEY: &str = "money";
pub const ERROR: &str = "error";
pub const RESULT: &str = "result";
pub const PROGRESS: &str = "progress";
pub const CALCULATION: &str = "calculation";
pub const MALFORMED: &str = "malformed";
pub const VERSION_MISMATCH: &str = "version";
pub const UNKNOWN_OPERATION: &str = "unknown_operation";
pub const REFERENCE_MISMATCH: &str = "reference_mismatch";
pub(crate) const UUID_LENGTH: usize = 36;
pub(crate) const UUID_SEPARATOR_POSITIONS: [usize; 4] = [8, 13, 18, 23];
