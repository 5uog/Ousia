// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

use ousia_domain::{Currency, Date, KnownValue};

#[derive(Clone, Debug, PartialEq)]
pub struct StateVariable {
  pub series_id: String,
  pub unit: String,
  pub transform: String,
}

#[derive(Clone, Debug, PartialEq)]
pub struct ModelSpec {
  pub id: String,
  pub revision: String,
  pub state_variables: Vec<StateVariable>,
  pub horizon_months: u32,
  pub estimation_method: String,
  pub coefficient_constraints: Vec<String>,
  pub long_run_assumptions: Vec<f64>,
  pub admissible_conditions: Vec<String>,
  pub seed: u64,
}

#[derive(Clone, Debug, PartialEq)]
pub enum CalculationDiagnostic {
  IneligibleDistribution,
  InsufficientFunds,
  NonFinite,
  Overflow,
  ReferenceMismatch,
}

#[derive(Clone, Debug, PartialEq)]
pub struct FittedModel {
  pub spec: ModelSpec,
  pub information_date: Date,
  pub sample_sha256: String,
  pub coefficients: Vec<f64>,
  pub residuals: Vec<Vec<f64>>,
  pub initial_state: Vec<f64>,
  pub diagnostics: Vec<CalculationDiagnostic>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct MarketObservation {
  pub date: Date,
  pub series_id: String,
  pub value: KnownValue<f64>,
  pub unit: String,
  pub currency: Option<Currency>,
}

#[derive(Clone, Debug, PartialEq)]
pub struct MarketPath {
  pub path_id: u64,
  pub model_revision: String,
  pub observations: Vec<MarketObservation>,
  pub diagnostics: Vec<CalculationDiagnostic>,
}
