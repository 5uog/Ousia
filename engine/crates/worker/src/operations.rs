// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

use crate::protocol::{MONEY, REFERENCE, UNKNOWN_OPERATION};
use ousia_domain::{Currency, Decimal, DecimalError, Money, Quantity, Rounding};

fn money(currency: &str, amount: &str) -> Result<Money, &'static str> {
  Ok(Money {
    currency: Currency::new(currency).map_err(|error| error.code())?,
    amount: amount.parse::<Decimal>().map_err(|error| error.code())?,
  })
}

fn result(value: Money) -> Vec<String> {
  vec![
    MONEY.into(),
    value.currency.code().into(),
    value.amount.to_string(),
  ]
}

pub fn calculate(fields: &[&str]) -> Result<Vec<String>, &'static str> {
  match fields {
    ["add", currency, amount, other_currency, other_amount] => {
      let value = money(currency, amount)?
        .checked_add(&money(other_currency, other_amount)?)
        .map_err(|error| error.code())?;

      Ok(result(value))
    }
    ["multiply", currency, amount, quantity, scale, mode] => {
      let scale = scale
        .parse::<u32>()
        .map_err(|_| DecimalError::Invalid.code())?;

      let rounding = match *mode {
        "half_even" => Rounding::HalfEven,
        "toward_zero" => Rounding::TowardZero,
        "floor" => Rounding::Floor,
        "ceiling" => Rounding::Ceiling,
        _ => return Err(DecimalError::Invalid.code()),
      };

      let quantity = Quantity::new(
        "reference".into(),
        quantity.parse::<Decimal>().map_err(|error| error.code())?,
      )
      .map_err(|error| error.code())?;
      let value = money(currency, amount)?
        .price_times(&quantity, scale, rounding)
        .map_err(|error| error.code())?;

      Ok(result(value))
    }
    [REFERENCE] => {
      ousia_market::verify();

      let expected =
        ousia_market::expected_price(100.0, 0.04, 0.04).ok_or(DecimalError::NonFinite.code())?;
      let variance = ousia_market::garch_expected(0.01, 0.1, 0.8, 0.25, 3)
        .ok_or(DecimalError::NonFinite.code())?;

      Ok(vec![
        REFERENCE.into(),
        expected.to_string(),
        variance.to_string(),
      ])
    }
    _ => Err(UNKNOWN_OPERATION),
  }
}
