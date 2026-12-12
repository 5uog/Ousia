// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

pub use crate::config::runtime_contract::VERSION;
include!(concat!(env!("OUT_DIR"), "/worker_kinds.rs"));
include!(concat!(env!("OUT_DIR"), "/rounding_modes.rs"));
pub const REFERENCE_QUANTITY_INSTRUMENT: &str = "reference";
include!(concat!(env!("OUT_DIR"), "/error_codes.rs"));
pub(crate) const UUID_LENGTH: usize = 36;
pub(crate) const UUID_SEPARATOR_POSITIONS: [usize; 4] = [8, 13, 18, 23];
