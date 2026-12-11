// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

use ousia_domain::MAX_SCALE;

pub(crate) use super::runtime_contract::{MAX_MONTHS, MIN_MONTHS, PROGRESS_INTERVAL};

pub(crate) const MAX_RATE_SCALE: u32 = MAX_SCALE - super::runtime_contract::RATE_SCALE_REDUCTION;
