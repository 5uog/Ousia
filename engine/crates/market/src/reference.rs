// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

use crate::fixtures::reference::{PRICE_INPUT, VARIANCE_INPUT};

pub fn expected_price(initial: f64, mean: f64, variance: f64) -> Option<f64> {
  if !initial.is_finite() || initial <= 0.0 || !mean.is_finite() || !variance.is_finite() || variance < 0.0 {
    return None;
  }

  let result = initial * (mean + variance / 2.0).exp();
  (result.is_finite() && result > 0.0).then_some(result)
}

pub fn garch_expected(omega: f64, alpha: f64, beta: f64, initial: f64, period: u32) -> Option<f64> {
  let persistence = alpha + beta;

  if ![omega, alpha, beta, initial].iter().all(|value| value.is_finite()) || omega <= 0.0 || alpha < 0.0 || beta < 0.0 || persistence >= 1.0 || initial <= 0.0 || period == 0 {
    return None;
  }

  let long_run = omega / (1.0 - persistence);
  let result = long_run + persistence.powf(f64::from(period - 1)) * (initial - long_run);
  (result.is_finite() && result > 0.0).then_some(result)
}

pub fn reference_price() -> Option<f64> {
  let (initial, mean, variance) = PRICE_INPUT;
  expected_price(initial, mean, variance)
}

pub fn reference_variance() -> Option<f64> {
  let (omega, alpha, beta, initial, period) = VARIANCE_INPUT;
  garch_expected(omega, alpha, beta, initial, period)
}
