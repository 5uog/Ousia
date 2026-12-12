// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

use crate::constants::values::{CURRENCY_CODE_LENGTH, FEBRUARY, GREGORIAN_CENTURY_INTERVAL, GREGORIAN_LEAP_CENTURY_INTERVAL, GREGORIAN_LEAP_YEAR_INTERVAL, GREGORIAN_MONTH_LENGTHS, LEAP_FEBRUARY_LENGTH, MAX_ISO_YEAR};
use crate::{Decimal, DecimalError, Rounding};

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Currency(String);

impl Currency {
  pub fn new(code: &str) -> Result<Self, DecimalError> {
    if code.len() != CURRENCY_CODE_LENGTH || !code.bytes().all(|byte| byte.is_ascii_uppercase()) {
      return Err(DecimalError::Invalid);
    }

    Ok(Self(code.to_owned()))
  }

  pub fn code(&self) -> &str {
    &self.0
  }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Money {
  pub currency: Currency,
  pub amount: Decimal,
}

impl Money {
  pub fn checked_add(&self, other: &Self) -> Result<Self, DecimalError> {
    if self.currency != other.currency {
      return Err(DecimalError::CurrencyMismatch);
    }

    Ok(Self { currency: self.currency.clone(), amount: self.amount.checked_add(other.amount)? })
  }

  pub fn price_times(&self, quantity: &Quantity, scale: u32, rounding: Rounding) -> Result<Self, DecimalError> {
    Ok(Self { currency: self.currency.clone(), amount: self.amount.checked_mul(quantity.amount, scale, rounding)? })
  }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Quantity {
  pub instrument: String,
  amount: Decimal,
}

impl Quantity {
  pub fn new(instrument: String, amount: Decimal) -> Result<Self, DecimalError> {
    if instrument.is_empty() || amount.is_negative() {
      return Err(DecimalError::Invalid);
    }

    Ok(Self { instrument, amount })
  }

  pub fn amount(&self) -> Decimal {
    self.amount
  }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub struct Date {
  year: u16,
  month: u8,
  day: u8,
}

impl Date {
  pub fn new(year: u16, month: u8, day: u8) -> Result<Self, DecimalError> {
    let leap = year.is_multiple_of(GREGORIAN_LEAP_YEAR_INTERVAL) && (!year.is_multiple_of(GREGORIAN_CENTURY_INTERVAL) || year.is_multiple_of(GREGORIAN_LEAP_CENTURY_INTERVAL));
    let days = if month == FEBRUARY && leap {
      LEAP_FEBRUARY_LENGTH
    } else {
      month.checked_sub(1).and_then(|index| GREGORIAN_MONTH_LENGTHS.get(usize::from(index))).copied().unwrap_or(0)
    };

    if year == 0 || year > MAX_ISO_YEAR || day == 0 || day > days {
      return Err(DecimalError::Invalid);
    }

    Ok(Self { year, month, day })
  }

  pub fn iso(self) -> String {
    format!("{:04}-{:02}-{:02}", self.year, self.month, self.day)
  }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum KnownValue<T> {
  Known(T),
  Estimated(T),
  Unknown,
}
