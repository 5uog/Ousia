// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

use crate::config::reference::{
  ABSOLUTE_TOLERANCE, MIXTURE_SAMPLE_COUNT, MIXTURE_SEED, MIXTURE_TOLERANCE, RELATIVE_TOLERANCE,
  REFERENCE_PRICE_INPUT, REFERENCE_VARIANCE_INPUT,
};

fn close(actual: f64, expected: f64) {
  let tolerance = ABSOLUTE_TOLERANCE.max(expected.abs() * RELATIVE_TOLERANCE);
  assert!(
    actual.is_finite() && (actual - expected).abs() <= tolerance,
    "{actual} != {expected}"
  );
}

fn condition(
  mean: [f64; 2],
  covariance: [[f64; 2]; 2],
  observed: f64,
  noise: f64,
) -> Option<([f64; 2], [[f64; 2]; 2])> {
  let variance = covariance[1][1] + noise;

  if variance <= 0.0 || !variance.is_finite() || noise < 0.0 {
    return None;
  }

  let gain = [covariance[0][1] / variance, covariance[1][1] / variance];
  let posterior = std::array::from_fn(|i| mean[i] + gain[i] * (observed - mean[1]));
  let adjusted =
    std::array::from_fn(|i| std::array::from_fn(|j| covariance[i][j] - gain[i] * covariance[1][j]));
  Some((posterior, adjusted))
}

fn smooth(noise: f64) -> (f64, f64, f64, f64, f64) {
  let filtered_mean = 2.0 * 2.0 / (2.0 + noise);
  let filtered_variance = 2.0 - 4.0 / (2.0 + noise);
  let gain = 0.5;
  (
    gain * filtered_mean,
    filtered_mean,
    1.0 + gain * gain * (filtered_variance - 2.0),
    gain * filtered_variance,
    filtered_variance,
  )
}

fn weight(state: usize) -> f64 {
  let s = [state & 1, (state >> 1) & 1, (state >> 2) & 1];
  let transition = [[0.9, 0.1], [0.2, 0.8]];
  let prior = [2.0 / 3.0, 1.0 / 3.0][s[0]] * transition[s[0]][s[1]] * transition[s[1]][s[2]];
  let mean = s.iter().sum::<usize>() as f64;
  prior * (-0.5 * (2.0 - mean).powi(2) / 3.0).exp()
}

fn verify_mixture() {
  let exact: [f64; 8] = std::array::from_fn(weight);
  let normalizer: f64 = exact.iter().sum();

  let mut totals = [0.0; 8];
  let mut state = MIXTURE_SEED;

  for _ in 0..MIXTURE_SAMPLE_COUNT {
    state ^= state << 13;
    state ^= state >> 7;
    state ^= state << 17;

    let path = (state & 7) as usize;
    totals[path] += 8.0 * weight(path);
  }

  let total: f64 = totals.iter().sum();

  for (sample, expected) in totals.iter().zip(exact.iter()) {
    assert!((sample / total - expected / normalizer).abs() < MIXTURE_TOLERANCE);
  }

  let posterior = [0.25_f64, 0.75];
  close(1.0 / posterior.iter().map(|x| x * x).sum::<f64>(), 1.6);

  let mixture_mean = (100.0 + 120.0) / 2.0;
  close(mixture_mean, 110.0);
  close(
    (4.0 + 16.0) / 2.0 + (100.0_f64 - mixture_mean).powi(2),
    110.0,
  );

  // Parameter draws must also be reweighted by their evidence.
  let evidence = [1.0_f64, 3.0];
  close(evidence[1] / evidence.iter().sum::<f64>(), 0.75);
}

pub fn expected_price(initial: f64, mean: f64, variance: f64) -> Option<f64> {
  if !initial.is_finite()
    || initial <= 0.0
    || !mean.is_finite()
    || !variance.is_finite()
    || variance < 0.0
  {
    return None;
  }

  let result = initial * (mean + variance / 2.0).exp();
  (result.is_finite() && result > 0.0).then_some(result)
}

pub fn garch_expected(omega: f64, alpha: f64, beta: f64, initial: f64, period: u32) -> Option<f64> {
  let persistence = alpha + beta;

  if ![omega, alpha, beta, initial]
    .iter()
    .all(|value| value.is_finite())
    || omega <= 0.0
    || alpha < 0.0
    || beta < 0.0
    || persistence >= 1.0
    || initial <= 0.0
    || period == 0
  {
    return None;
  }

  let long_run = omega / (1.0 - persistence);
  let result = long_run + persistence.powf(f64::from(period - 1)) * (initial - long_run);
  (result.is_finite() && result > 0.0).then_some(result)
}

pub fn reference_price() -> Option<f64> {
  let (initial, mean, variance) = REFERENCE_PRICE_INPUT;
  expected_price(initial, mean, variance)
}

pub fn reference_variance() -> Option<f64> {
  let (omega, alpha, beta, initial, period) = REFERENCE_VARIANCE_INPUT;
  garch_expected(omega, alpha, beta, initial, period)
}

pub fn verify() {
  close(
    reference_price().unwrap(),
    106.18365465453596,
  );
  assert!(expected_price(100.0, 0.04, -0.04).is_none());
  assert!(garch_expected(0.01, 0.2, 0.8, 0.25, 2).is_none());
  close(garch_expected(0.01, 0.1, 0.8, 0.25, 2).unwrap(), 0.235);
  close(reference_variance().unwrap(), 0.2215);

  let mean = 1.08_f64.ln() - 0.04 / 2.0;
  close(mean, 0.0569610411361284);
  close((mean + 0.04 / 2.0).exp(), 1.08);

  let mut h = 0.25;
  close(0.01 / (1.0 - 0.1 - 0.8), 0.1);
  h = 0.01 + (0.1 + 0.8) * h;
  close(h, 0.235);
  h = 0.01 + (0.1 + 0.8) * h;
  close(h, 0.2215);

  close(2.0 * 0.5_f64.powi(3), 0.25);
  close(2.0 + 2.0 * 2.0_f64.powf(-12.0 / 12.0), 3.0);
  close(2.0 + 2.0 * 2.0_f64.powf(-24.0 / 12.0), 2.5);
  close(0.03 - 0.02 - 0.04, -0.03);

  for noise in [0.0, 1.0] {
    let (m, c) = condition([0.0; 2], [[1.0, 1.0], [1.0, 2.0]], 2.0, noise).unwrap();
    let (a, b, v, cov, w) = smooth(noise);
    for (x, y) in [
      (m[0], a),
      (m[1], b),
      (c[0][0], v),
      (c[0][1], cov),
      (c[1][1], w),
    ] {
      close(x, y);
    }
    if noise == 0.0 {
      close(m[0], 1.0);
      close(c[0][0], 0.5);
      close(c[1][1], 0.0);
    } else {
      close(m[0], 2.0 / 3.0);
      close(m[1], 4.0 / 3.0);
      close(c[0][0], 2.0 / 3.0);
      close(c[0][1], 1.0 / 3.0);
      close(c[1][1], 2.0 / 3.0);
    }
  }
  assert!(condition([0.0, 2.0], [[0.0; 2]; 2], 3.0, 0.0).is_none());

  verify_mixture();
  close(0.2 / (0.1 + 0.2), 2.0 / 3.0);
  close(1.0 / 0.1, 10.0);
  close(1.0 / 0.2, 5.0);

  let distribution = 110.0 * 0.1;
  close(distribution, 11.0);
  close(110.0 - distribution, 99.0);

  close(100.0 * (-0.03_f64).exp(), 97.04455335485082);
  close(
    100.0 * ((-0.04_f64).exp() - (-0.03_f64).exp()),
    -0.9656094396184978,
  );
  close(120.0 * (-0.02_f64).exp(), 117.62384079681063);
  close(0.4 * 1.03 / (0.08 - 0.03), 8.24);
  close(0.02 + 0.04, 0.06);

  let values = [(100.0, 0.25), (200.0, 0.75)];
  close(
    values.iter().map(|(value, weight)| value * weight).sum(),
    175.0,
  );

  let mut accumulated = 0.0;
  let median = values
    .iter()
    .find(|(_, weight)| {
      accumulated += weight;
      accumulated >= 0.5
    })
    .unwrap()
    .0;

  close(median, 200.0);
  close(
    values
      .iter()
      .filter(|(value, _)| *value >= 150.0)
      .map(|(_, weight)| weight)
      .sum(),
    0.75,
  );

  // Exact minor-unit accounting; distribution reinvested after tax at a fixed price.
  let gross: i64 = 1100;
  let withheld = gross * 20315 / 100000;
  let cash = gross - withheld;
  let purchased = cash / 100;
  assert_eq!(purchased * 100 + cash % 100 + withheld, gross);
}
