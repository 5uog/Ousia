// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

// Product reference operation inputs and independent expected values.
pub(crate) const PRICE_INPUT: (f64, f64, f64) = (100.0, 0.04, 0.04);
pub(crate) const PRICE_EXPECTED: f64 = 106.18365465453596;
pub(crate) const INVALID_PRICE_INPUT: (f64, f64, f64) = (100.0, 0.04, -0.04);
pub(crate) const VARIANCE_INPUT: (f64, f64, f64, f64, u32) = (0.01, 0.1, 0.8, 0.25, 3);
pub(crate) const INVALID_VARIANCE_INPUT: (f64, f64, f64, f64, u32) = (0.01, 0.2, 0.8, 0.25, 2);
pub(crate) const SECOND_VARIANCE_INPUT: (f64, f64, f64, f64, u32) = (0.01, 0.1, 0.8, 0.25, 2);
pub(crate) const SECOND_VARIANCE_EXPECTED: f64 = 0.235;
pub(crate) const THIRD_VARIANCE_EXPECTED: f64 = 0.2215;
pub(crate) const LONG_RUN_VARIANCE_EXPECTED: f64 = 0.1;
pub(crate) const TARGET_GROWTH: f64 = 1.08;
pub(crate) const TARGET_GROWTH_VARIANCE: f64 = 0.04;
pub(crate) const LOG_GROWTH_EXPECTED: f64 = 0.0569610411361284;

pub(crate) const DECAY_INPUT: (f64, f64, i32) = (2.0, 0.5, 3);
pub(crate) const DECAY_EXPECTED: f64 = 0.25;
pub(crate) const HALF_LIFE_INPUT: (f64, f64, f64, f64) = (2.0, 2.0, 2.0, 12.0);
pub(crate) const HALF_LIFE_CASES: [(f64, f64); 2] = [(12.0, 3.0), (24.0, 2.5)];
pub(crate) const NET_GROWTH_INPUT: (f64, f64, f64) = (0.03, 0.02, 0.04);
pub(crate) const NET_GROWTH_EXPECTED: f64 = -0.03;

pub(crate) const CONDITIONAL_MEAN: [f64; 2] = [0.0; 2];
pub(crate) const CONDITIONAL_COVARIANCE: [[f64; 2]; 2] = [[1.0, 1.0], [1.0, 2.0]];
pub(crate) const OBSERVED_STATE: f64 = 2.0;
pub(crate) const SMOOTHING_GAIN: f64 = 0.5;
pub(crate) const NOISELESS_OBSERVATION: f64 = 0.0;
pub(crate) const NOISY_OBSERVATION: f64 = 1.0;
pub(crate) const NOISELESS_EXPECTED: (f64, f64, f64) = (1.0, 0.5, 0.0);
pub(crate) const NOISY_EXPECTED: (f64, f64, f64, f64, f64) = (2.0 / 3.0, 4.0 / 3.0, 2.0 / 3.0, 1.0 / 3.0, 2.0 / 3.0);
pub(crate) const DEGENERATE_MEAN: [f64; 2] = [0.0, 2.0];
pub(crate) const DEGENERATE_COVARIANCE: [[f64; 2]; 2] = [[0.0; 2]; 2];
pub(crate) const DEGENERATE_OBSERVATION: f64 = 3.0;

pub(crate) const MIXTURE_SEED: u64 = 0x5a17_12d4;
pub(crate) const MIXTURE_STEPS: usize = 3;
pub(crate) const MIXTURE_PATH_COUNT: usize = 1 << MIXTURE_STEPS;
pub(crate) const MIXTURE_TRANSITION: [[f64; 2]; 2] = [[0.9, 0.1], [0.2, 0.8]];
pub(crate) const MIXTURE_PRIOR: [f64; 2] = [2.0 / 3.0, 1.0 / 3.0];
pub(crate) const MIXTURE_OBSERVATION: f64 = 2.0;
pub(crate) const MIXTURE_OBSERVATION_VARIANCE: f64 = 3.0;
pub(crate) const POSTERIOR_WEIGHTS: [f64; 2] = [0.25, 0.75];
pub(crate) const EFFECTIVE_SAMPLE_SIZE_EXPECTED: f64 = 1.6;
pub(crate) const MIXTURE_MEANS: (f64, f64) = (100.0, 120.0);
pub(crate) const MIXTURE_VARIANCES: (f64, f64) = (4.0, 16.0);
pub(crate) const MIXTURE_MEAN_EXPECTED: f64 = 110.0;
pub(crate) const MIXTURE_VARIANCE_EXPECTED: f64 = 110.0;
pub(crate) const PARAMETER_EVIDENCE: [f64; 2] = [1.0, 3.0];
pub(crate) const REWEIGHTED_EVIDENCE_EXPECTED: f64 = 0.75;
pub(crate) const STATIONARY_PROBABILITY_EXPECTED: f64 = 2.0 / 3.0;
pub(crate) const FIRST_REGIME_DURATION_EXPECTED: f64 = 10.0;
pub(crate) const SECOND_REGIME_DURATION_EXPECTED: f64 = 5.0;

pub(crate) const DISTRIBUTION_INPUT: (f64, f64) = (110.0, 0.1);
pub(crate) const DISTRIBUTION_EXPECTED: f64 = 11.0;
pub(crate) const EX_DISTRIBUTION_EXPECTED: f64 = 99.0;
pub(crate) const DISCOUNT_INPUT: (f64, f64) = (100.0, -0.03);
pub(crate) const DISCOUNT_EXPECTED: f64 = 97.04455335485082;
pub(crate) const SHOCKED_DISCOUNT_EXPONENT: f64 = -0.04;
pub(crate) const DISCOUNT_SHOCK_EXPECTED: f64 = -0.9656094396184978;
pub(crate) const BOND_DISCOUNT_INPUT: (f64, f64) = (120.0, -0.02);
pub(crate) const BOND_DISCOUNT_EXPECTED: f64 = 117.62384079681063;
pub(crate) const DIVIDEND_VALUATION_INPUT: (f64, f64, f64, f64) = (0.4, 1.03, 0.08, 0.03);
pub(crate) const DIVIDEND_VALUATION_EXPECTED: f64 = 8.24;
pub(crate) const NOMINAL_GROWTH_COMPONENTS: (f64, f64) = (0.02, 0.04);
pub(crate) const NOMINAL_GROWTH_EXPECTED: f64 = 0.06;

pub(crate) const WEIGHTED_VALUES: [(f64, f64); 2] = [(100.0, 0.25), (200.0, 0.75)];
pub(crate) const WEIGHTED_MEAN_EXPECTED: f64 = 175.0;
pub(crate) const WEIGHTED_MEDIAN_EXPECTED: f64 = 200.0;
pub(crate) const TARGET_VALUE: f64 = 150.0;
pub(crate) const TARGET_PROBABILITY_EXPECTED: f64 = 0.75;

pub(crate) const GROSS_DISTRIBUTION_MINOR_UNITS: i64 = 1100;
pub(crate) const WITHHOLDING_RATE: (i64, i64) = (20315, 100000);
pub(crate) const REINVESTMENT_PRICE_MINOR_UNITS: i64 = 100;
