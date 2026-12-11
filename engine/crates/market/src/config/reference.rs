// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

pub(crate) const ABSOLUTE_TOLERANCE: f64 = 1e-12;
pub(crate) const RELATIVE_TOLERANCE: f64 = 1e-10;
pub(crate) const MIXTURE_SAMPLE_COUNT: usize = 200_000;
pub(crate) const MIXTURE_SEED: u64 = 0x5a17_12d4;
pub(crate) const MIXTURE_TOLERANCE: f64 = 0.01;

pub(crate) const REFERENCE_PRICE_INPUT: (f64, f64, f64) = (100.0, 0.04, 0.04);
pub(crate) const REFERENCE_VARIANCE_INPUT: (f64, f64, f64, f64, u32) = (0.01, 0.1, 0.8, 0.25, 3);
