// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

#[path = "fixtures/domain.fixture.rs"]
mod fixture;

use fixture::{
  CENT_SCALE, EXACT_SUM, FEBRUARY, HALF_EVEN_CASES, INTEGER_SCALE, INVALID_DECIMALS, JPY,
  LARGE_DECIMAL, LEAP_DATE_ISO, LEAP_DAY, LEAP_YEAR, NEGATIVE_QUANTITY, NON_LEAP_YEAR,
  OVERFLOW_EXPONENT, QUANTITY_INSTRUMENT, SMALL_DECIMAL, UNIT_DECIMAL, USD,
};
use ousia_domain::{Currency, Date, Decimal, DecimalError, Money, Quantity, Rounding};

#[test]
fn exact_accounting() {
  let large: Decimal = LARGE_DECIMAL.parse().unwrap();
  let small: Decimal = SMALL_DECIMAL.parse().unwrap();
  assert_eq!(large.checked_add(small).unwrap().to_string(), EXACT_SUM);

  let maximum: Decimal = i128::MAX.to_string().parse().unwrap();
  assert_eq!(
    maximum.checked_add(UNIT_DECIMAL.parse().unwrap()),
    Err(DecimalError::Overflow)
  );
  assert_eq!(
    i128::MIN
      .to_string()
      .parse::<Decimal>()
      .unwrap()
      .to_string(),
    i128::MIN.to_string()
  );

  for (value, expected) in HALF_EVEN_CASES {
    assert_eq!(
      value
        .parse::<Decimal>()
        .unwrap()
        .checked_mul(
          UNIT_DECIMAL.parse().unwrap(),
          INTEGER_SCALE,
          Rounding::HalfEven
        )
        .unwrap()
        .to_string(),
      expected
    );
  }

  assert_eq!(
    Decimal::from_f64(f64::INFINITY, CENT_SCALE, Rounding::HalfEven),
    Err(DecimalError::NonFinite)
  );
  assert_eq!(
    Decimal::from_f64(
      2_f64.powi(OVERFLOW_EXPONENT),
      INTEGER_SCALE,
      Rounding::HalfEven
    ),
    Err(DecimalError::Overflow)
  );

  for invalid in INVALID_DECIMALS {
    assert!(invalid.parse::<Decimal>().is_err());
  }
  assert!(
    Quantity::new(
      QUANTITY_INSTRUMENT.into(),
      NEGATIVE_QUANTITY.parse().unwrap()
    )
    .is_err()
  );

  assert_eq!(
    Date::new(LEAP_YEAR, FEBRUARY, LEAP_DAY).unwrap().iso(),
    LEAP_DATE_ISO
  );
  assert!(Date::new(NON_LEAP_YEAR, FEBRUARY, LEAP_DAY).is_err());

  let jpy = Money {
    currency: Currency::new(JPY).unwrap(),
    amount: large,
  };
  let usd = Money {
    currency: Currency::new(USD).unwrap(),
    amount: small,
  };
  assert_eq!(jpy.checked_add(&usd), Err(DecimalError::CurrencyMismatch));
}
