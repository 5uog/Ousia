// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

use crate::protocol::{MALFORMED, PROJECTION};
use ousia_domain::{Currency, Decimal, DecimalError, MAX_SCALE, Rounding};

const MAX_MONTHS: u32 = 1200;
const PROGRESS_INTERVAL: u32 = 12;
const MAX_RATE_SCALE: u32 = MAX_SCALE - 2;

pub fn calculate(
  fields: &[&str],
  mut progress: impl FnMut(u32, u32) -> Result<(), &'static str>,
) -> Result<Vec<String>, &'static str> {
  let [currency, initial, contribution, rate, months, scale] = fields else {
    return Err(MALFORMED);
  };

  let currency = Currency::new(currency).map_err(|error| error.code())?;
  let months = months
    .parse::<u32>()
    .map_err(|_| DecimalError::Invalid.code())?;
  let scale = scale
    .parse::<u32>()
    .map_err(|_| DecimalError::Invalid.code())?;

  if !(1..=MAX_MONTHS).contains(&months) || scale > MAX_SCALE {
    return Err(DecimalError::Invalid.code());
  }

  let parse = |value: &str| value.parse::<Decimal>().map_err(|error| error.code());
  let initial = parse(initial)?;
  let contribution = parse(contribution)?;
  let rate = parse(rate)?;

  if initial.is_negative()
    || contribution.is_negative()
    || initial.scale() > scale
    || contribution.scale() > scale
    || rate.scale() > MAX_RATE_SCALE
  {
    return Err(DecimalError::Invalid.code());
  }

  let one = Decimal::new(1, 0).map_err(|error| error.code())?;
  let factor = one
    .checked_add(rate.percent().map_err(|error| error.code())?)
    .map_err(|error| error.code())?;

  if factor.is_negative() {
    return Err(DecimalError::Invalid.code());
  }

  let quantize = |value: Decimal| {
    value
      .checked_mul(one, scale, Rounding::HalfEven)
      .map_err(|error| error.code())
  };

  let mut balance = quantize(initial)?;
  let contribution = quantize(contribution)?;
  let mut contributed = balance;
  let mut series = vec!["0".into(), balance.to_string()];

  progress(0, months)?;

  for month in 1..=months {
    balance = balance
      .checked_mul(factor, scale, Rounding::HalfEven)
      .and_then(|value| value.checked_add(contribution))
      .map_err(|error| error.code())?;
    contributed = contributed
      .checked_add(contribution)
      .map_err(|error| error.code())?;
    series.extend([month.to_string(), balance.to_string()]);

    if month % PROGRESS_INTERVAL == 0 || month == months {
      progress(month, months)?;
    }
  }

  let gain = balance
    .checked_sub(contributed)
    .map_err(|error| error.code())?;
  let mut result = vec![
    PROJECTION.into(),
    currency.code().into(),
    contributed.to_string(),
    gain.to_string(),
  ];
  result.extend(series);

  Ok(result)
}
