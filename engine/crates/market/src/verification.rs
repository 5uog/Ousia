// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

use crate::config::reference::{ABSOLUTE_TOLERANCE, MIXTURE_SAMPLE_COUNT, MIXTURE_TOLERANCE, RELATIVE_TOLERANCE};
use crate::constants::random::{XORSHIFT_LEFT_FIRST, XORSHIFT_LEFT_LAST, XORSHIFT_RIGHT};
use crate::fixtures::reference as cases;
use crate::reference::{expected_price, garch_expected, reference_price, reference_variance};

fn close(actual: f64, expected: f64) {
  let tolerance = ABSOLUTE_TOLERANCE.max(expected.abs() * RELATIVE_TOLERANCE);
  assert!(actual.is_finite() && (actual - expected).abs() <= tolerance, "{actual} != {expected}");
}

fn condition(mean: [f64; 2], covariance: [[f64; 2]; 2], observed: f64, noise: f64) -> Option<([f64; 2], [[f64; 2]; 2])> {
  let variance = covariance[1][1] + noise;

  if variance <= 0.0 || !variance.is_finite() || noise < 0.0 {
    return None;
  }

  let gain = [covariance[0][1] / variance, covariance[1][1] / variance];
  let posterior = std::array::from_fn(|i| mean[i] + gain[i] * (observed - mean[1]));
  let adjusted = std::array::from_fn(|i| std::array::from_fn(|j| covariance[i][j] - gain[i] * covariance[1][j]));
  Some((posterior, adjusted))
}

fn smooth(noise: f64) -> (f64, f64, f64, f64, f64) {
  let prior_variance = cases::CONDITIONAL_COVARIANCE[1][1];
  let filtered_mean = prior_variance * cases::OBSERVED_STATE / (prior_variance + noise);
  let filtered_variance = prior_variance - prior_variance * prior_variance / (prior_variance + noise);
  let gain = cases::SMOOTHING_GAIN;
  (gain * filtered_mean, filtered_mean, cases::CONDITIONAL_COVARIANCE[0][0] + gain * gain * (filtered_variance - prior_variance), gain * filtered_variance, filtered_variance)
}

fn weight(state: usize) -> f64 {
  let s: [usize; cases::MIXTURE_STEPS] = std::array::from_fn(|step| (state >> step) & 1);
  let prior = cases::MIXTURE_PRIOR[s[0]] * cases::MIXTURE_TRANSITION[s[0]][s[1]] * cases::MIXTURE_TRANSITION[s[1]][s[2]];
  let mean = s.iter().sum::<usize>() as f64;
  prior * (-0.5 * (cases::MIXTURE_OBSERVATION - mean).powi(2) / cases::MIXTURE_OBSERVATION_VARIANCE).exp()
}

fn verify_mixture() {
  let exact: [f64; cases::MIXTURE_PATH_COUNT] = std::array::from_fn(weight);
  let normalizer: f64 = exact.iter().sum();

  let mut totals = [0.0; cases::MIXTURE_PATH_COUNT];
  let mut state = cases::MIXTURE_SEED;

  for _ in 0..MIXTURE_SAMPLE_COUNT {
    state ^= state << XORSHIFT_LEFT_FIRST;
    state ^= state >> XORSHIFT_RIGHT;
    state ^= state << XORSHIFT_LEFT_LAST;

    let path = (state & (cases::MIXTURE_PATH_COUNT - 1) as u64) as usize;
    totals[path] += cases::MIXTURE_PATH_COUNT as f64 * weight(path);
  }

  let total: f64 = totals.iter().sum();

  for (sample, expected) in totals.iter().zip(exact.iter()) {
    assert!((sample / total - expected / normalizer).abs() < MIXTURE_TOLERANCE);
  }

  close(1.0 / cases::POSTERIOR_WEIGHTS.iter().map(|x| x * x).sum::<f64>(), cases::EFFECTIVE_SAMPLE_SIZE_EXPECTED);

  let (first_mean, second_mean) = cases::MIXTURE_MEANS;
  let (first_variance, second_variance) = cases::MIXTURE_VARIANCES;
  let mixture_mean = (first_mean + second_mean) / 2.0;
  close(mixture_mean, cases::MIXTURE_MEAN_EXPECTED);
  close((first_variance + second_variance) / 2.0 + (first_mean - mixture_mean).powi(2), cases::MIXTURE_VARIANCE_EXPECTED);

  // Parameter draws must also be reweighted by their evidence.
  close(cases::PARAMETER_EVIDENCE[1] / cases::PARAMETER_EVIDENCE.iter().sum::<f64>(), cases::REWEIGHTED_EVIDENCE_EXPECTED);
}

pub fn verify() {
  close(reference_price().unwrap(), cases::PRICE_EXPECTED);
  let (initial, mean, variance) = cases::INVALID_PRICE_INPUT;
  assert!(expected_price(initial, mean, variance).is_none());
  let (omega, alpha, beta, initial, period) = cases::INVALID_VARIANCE_INPUT;
  assert!(garch_expected(omega, alpha, beta, initial, period).is_none());
  let (omega, alpha, beta, initial, period) = cases::SECOND_VARIANCE_INPUT;
  close(garch_expected(omega, alpha, beta, initial, period).unwrap(), cases::SECOND_VARIANCE_EXPECTED);
  close(reference_variance().unwrap(), cases::THIRD_VARIANCE_EXPECTED);

  let mean = cases::TARGET_GROWTH.ln() - cases::TARGET_GROWTH_VARIANCE / 2.0;
  close(mean, cases::LOG_GROWTH_EXPECTED);
  close((mean + cases::TARGET_GROWTH_VARIANCE / 2.0).exp(), cases::TARGET_GROWTH);

  let (omega, alpha, beta, mut h, _) = cases::VARIANCE_INPUT;
  close(omega / (1.0 - alpha - beta), cases::LONG_RUN_VARIANCE_EXPECTED);
  h = omega + (alpha + beta) * h;
  close(h, cases::SECOND_VARIANCE_EXPECTED);
  h = omega + (alpha + beta) * h;
  close(h, cases::THIRD_VARIANCE_EXPECTED);

  let (initial, decay, periods) = cases::DECAY_INPUT;
  close(initial * decay.powi(periods), cases::DECAY_EXPECTED);
  let (baseline, deviation, base, half_life) = cases::HALF_LIFE_INPUT;
  for (elapsed, expected) in cases::HALF_LIFE_CASES {
    close(baseline + deviation * base.powf(-elapsed / half_life), expected);
  }

  let (growth, fee, inflation) = cases::NET_GROWTH_INPUT;
  close(growth - fee - inflation, cases::NET_GROWTH_EXPECTED);

  for noise in [cases::NOISELESS_OBSERVATION, cases::NOISY_OBSERVATION] {
    let (m, c) = condition(cases::CONDITIONAL_MEAN, cases::CONDITIONAL_COVARIANCE, cases::OBSERVED_STATE, noise).unwrap();
    let (a, b, v, cov, w) = smooth(noise);
    for (x, y) in [(m[0], a), (m[1], b), (c[0][0], v), (c[0][1], cov), (c[1][1], w)] {
      close(x, y);
    }
    if noise == cases::NOISELESS_OBSERVATION {
      let (mean, variance, observed_variance) = cases::NOISELESS_EXPECTED;
      close(m[0], mean);
      close(c[0][0], variance);
      close(c[1][1], observed_variance);
    } else {
      let (first_mean, second_mean, first_variance, covariance, second_variance) = cases::NOISY_EXPECTED;
      close(m[0], first_mean);
      close(m[1], second_mean);
      close(c[0][0], first_variance);
      close(c[0][1], covariance);
      close(c[1][1], second_variance);
    }
  }
  assert!(condition(cases::DEGENERATE_MEAN, cases::DEGENERATE_COVARIANCE, cases::DEGENERATE_OBSERVATION, cases::NOISELESS_OBSERVATION).is_none());

  verify_mixture();
  let first_exit = cases::MIXTURE_TRANSITION[0][1];
  let second_exit = cases::MIXTURE_TRANSITION[1][0];
  close(second_exit / (first_exit + second_exit), cases::STATIONARY_PROBABILITY_EXPECTED);
  close(1.0 / first_exit, cases::FIRST_REGIME_DURATION_EXPECTED);
  close(1.0 / second_exit, cases::SECOND_REGIME_DURATION_EXPECTED);

  let (price, rate) = cases::DISTRIBUTION_INPUT;
  let distribution = price * rate;
  close(distribution, cases::DISTRIBUTION_EXPECTED);
  close(price - distribution, cases::EX_DISTRIBUTION_EXPECTED);

  let (value, exponent) = cases::DISCOUNT_INPUT;
  close(value * exponent.exp(), cases::DISCOUNT_EXPECTED);
  close(value * (cases::SHOCKED_DISCOUNT_EXPONENT.exp() - exponent.exp()), cases::DISCOUNT_SHOCK_EXPECTED);
  let (value, exponent) = cases::BOND_DISCOUNT_INPUT;
  close(value * exponent.exp(), cases::BOND_DISCOUNT_EXPECTED);
  let (dividend, growth, discount_rate, long_run_growth) = cases::DIVIDEND_VALUATION_INPUT;
  close(dividend * growth / (discount_rate - long_run_growth), cases::DIVIDEND_VALUATION_EXPECTED);
  let (first, second) = cases::NOMINAL_GROWTH_COMPONENTS;
  close(first + second, cases::NOMINAL_GROWTH_EXPECTED);

  let values = cases::WEIGHTED_VALUES;
  close(values.iter().map(|(value, weight)| value * weight).sum(), cases::WEIGHTED_MEAN_EXPECTED);

  let mut accumulated = 0.0;
  let median = values
    .iter()
    .find(|(_, weight)| {
      accumulated += weight;
      accumulated >= 0.5
    })
    .unwrap()
    .0;

  close(median, cases::WEIGHTED_MEDIAN_EXPECTED);
  close(values.iter().filter(|(value, _)| *value >= cases::TARGET_VALUE).map(|(_, weight)| weight).sum(), cases::TARGET_PROBABILITY_EXPECTED);

  // Exact minor-unit accounting; distribution reinvested after tax at a fixed price.
  let gross = cases::GROSS_DISTRIBUTION_MINOR_UNITS;
  let (numerator, denominator) = cases::WITHHOLDING_RATE;
  let withheld = gross * numerator / denominator;
  let cash = gross - withheld;
  let purchased = cash / cases::REINVESTMENT_PRICE_MINOR_UNITS;
  assert_eq!(purchased * cases::REINVESTMENT_PRICE_MINOR_UNITS + cash % cases::REINVESTMENT_PRICE_MINOR_UNITS + withheld, gross);
}
