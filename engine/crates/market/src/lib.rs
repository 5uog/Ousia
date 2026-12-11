// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

mod config;
mod contract;
mod reference;

pub use contract::{
  CalculationDiagnostic, FittedModel, MarketObservation, MarketPath, ModelSpec, StateVariable,
};
pub use reference::{expected_price, garch_expected, reference_price, reference_variance, verify};
