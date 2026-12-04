// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

use ousia_domain::{Currency, Date, Decimal, DecimalError, Money, Quantity, Rounding};

#[test]
fn exact_accounting() {
  let a: Decimal = "9007199254740993.10".parse().unwrap();
  let b: Decimal = "0.20".parse().unwrap();
  assert_eq!(a.checked_add(b).unwrap().to_string(), "9007199254740993.30");

  let maximum: Decimal = i128::MAX.to_string().parse().unwrap();
  assert_eq!(
    maximum.checked_add("1".parse().unwrap()),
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

  for (value, expected) in [("2.5", "2"), ("3.5", "4"), ("-2.5", "-2"), ("-3.5", "-4")] {
    assert_eq!(
      value
        .parse::<Decimal>()
        .unwrap()
        .checked_mul("1".parse().unwrap(), 0, Rounding::HalfEven)
        .unwrap()
        .to_string(),
      expected
    );
  }

  assert_eq!(
    Decimal::from_f64(f64::INFINITY, 2, Rounding::HalfEven),
    Err(DecimalError::NonFinite)
  );
  assert_eq!(
    Decimal::from_f64(2_f64.powi(127), 0, Rounding::HalfEven),
    Err(DecimalError::Overflow)
  );

  assert!("1e3".parse::<Decimal>().is_err());
  assert!("00.1".parse::<Decimal>().is_err());
  assert!(Quantity::new("test".into(), "-1".parse().unwrap()).is_err());

  assert_eq!(Date::new(2024, 2, 29).unwrap().iso(), "2024-02-29");
  assert!(Date::new(2025, 2, 29).is_err());

  let jpy = Money {
    currency: Currency::new("JPY").unwrap(),
    amount: a,
  };
  let usd = Money {
    currency: Currency::new("USD").unwrap(),
    amount: b,
  };
  assert_eq!(jpy.checked_add(&usd), Err(DecimalError::CurrencyMismatch));
}
