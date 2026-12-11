// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

pub use crate::config::decimal::MAX_SCALE;
use crate::config::decimal::{CURRENCY_MISMATCH, INVALID_DECIMAL, NON_FINITE, OVERFLOW};

use std::{fmt, str::FromStr};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DecimalError {
  Invalid,
  Overflow,
  CurrencyMismatch,
  NonFinite,
}

impl DecimalError {
  pub fn code(self) -> &'static str {
    match self {
      Self::Invalid => INVALID_DECIMAL,
      Self::Overflow => OVERFLOW,
      Self::CurrencyMismatch => CURRENCY_MISMATCH,
      Self::NonFinite => NON_FINITE,
    }
  }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Rounding {
  TowardZero,
  HalfEven,
  Floor,
  Ceiling,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Decimal {
  coefficient: i128,
  scale: u32,
}

fn power(scale: u32) -> Result<i128, DecimalError> {
  10_i128.checked_pow(scale).ok_or(DecimalError::Overflow)
}

impl Decimal {
  pub fn new(coefficient: i128, scale: u32) -> Result<Self, DecimalError> {
    if scale > MAX_SCALE {
      return Err(DecimalError::Invalid);
    }

    Ok(Self { coefficient, scale })
  }

  pub fn scale(self) -> u32 {
    self.scale
  }

  pub fn percent(self) -> Result<Self, DecimalError> {
    Self::new(self.coefficient, self.scale + 2)
  }

  pub fn checked_sub(self, other: Self) -> Result<Self, DecimalError> {
    let scale = self.scale.max(other.scale);
    let coefficient = self
      .rescale(scale)?
      .checked_sub(other.rescale(scale)?)
      .ok_or(DecimalError::Overflow)?;

    Self::new(coefficient, scale)
  }

  pub fn is_negative(self) -> bool {
    self.coefficient < 0
  }

  fn rescale(self, scale: u32) -> Result<i128, DecimalError> {
    self
      .coefficient
      .checked_mul(power(scale - self.scale)?)
      .ok_or(DecimalError::Overflow)
  }

  pub fn checked_add(self, other: Self) -> Result<Self, DecimalError> {
    let scale = self.scale.max(other.scale);
    let coefficient = self
      .rescale(scale)?
      .checked_add(other.rescale(scale)?)
      .ok_or(DecimalError::Overflow)?;

    Self::new(coefficient, scale)
  }

  pub fn checked_mul(
    self,
    other: Self,
    scale: u32,
    rounding: Rounding,
  ) -> Result<Self, DecimalError> {
    if scale > MAX_SCALE {
      return Err(DecimalError::Invalid);
    }

    let coefficient = self
      .coefficient
      .checked_mul(other.coefficient)
      .ok_or(DecimalError::Overflow)?;
    let source_scale = self.scale + other.scale;

    let result = if scale >= source_scale {
      coefficient
        .checked_mul(power(scale - source_scale)?)
        .ok_or(DecimalError::Overflow)?
    } else {
      let divisor = power(source_scale - scale)?;
      let quotient = coefficient / divisor;
      let remainder = coefficient % divisor;

      let step = match rounding {
        Rounding::TowardZero => 0,
        Rounding::Floor if remainder < 0 => -1,
        Rounding::Ceiling if remainder > 0 => 1,
        Rounding::HalfEven
          if remainder.abs() > divisor / 2
            || (remainder.abs() == divisor / 2 && quotient % 2 != 0) =>
        {
          coefficient.signum()
        }
        _ => 0,
      };

      quotient.checked_add(step).ok_or(DecimalError::Overflow)?
    };

    Self::new(result, scale)
  }

  // Explicit conversion of a binary statistical value into the accounting domain.
  pub fn from_f64(value: f64, scale: u32, rounding: Rounding) -> Result<Self, DecimalError> {
    if scale > MAX_SCALE {
      return Err(DecimalError::Invalid);
    }
    if !value.is_finite() {
      return Err(DecimalError::NonFinite);
    }

    let scaled = value * 10_f64.powi(scale as i32);
    let rounded = match rounding {
      Rounding::TowardZero => scaled.trunc(),
      Rounding::HalfEven => scaled.round_ties_even(),
      Rounding::Floor => scaled.floor(),
      Rounding::Ceiling => scaled.ceil(),
    };
    let boundary = 2_f64.powi(127);

    if !rounded.is_finite() || rounded < -boundary || rounded >= boundary {
      return Err(DecimalError::Overflow);
    }

    Self::new(rounded as i128, scale)
  }
}

impl FromStr for Decimal {
  type Err = DecimalError;

  fn from_str(value: &str) -> Result<Self, Self::Err> {
    let unsigned = value.strip_prefix('-').unwrap_or(value);
    let (whole, fraction) = unsigned.split_once('.').unwrap_or((unsigned, ""));

    if whole.is_empty()
      || (whole.len() > 1 && whole.starts_with('0'))
      || !whole.bytes().all(|c| c.is_ascii_digit())
      || !fraction.bytes().all(|c| c.is_ascii_digit())
      || (unsigned.contains('.') && fraction.is_empty())
      || fraction.len() > MAX_SCALE as usize
    {
      return Err(DecimalError::Invalid);
    }

    let signed = format!(
      "{}{}{}",
      if value.starts_with('-') { "-" } else { "" },
      whole,
      fraction
    );
    let coefficient = signed.parse::<i128>().map_err(|_| DecimalError::Overflow)?;

    Self::new(coefficient, fraction.len() as u32)
  }
}

impl fmt::Display for Decimal {
  fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
    if self.coefficient < 0 {
      formatter.write_str("-")?;
    }

    let digits = self.coefficient.unsigned_abs();
    if self.scale == 0 {
      return write!(formatter, "{digits}");
    }

    let divisor = 10_u128.pow(self.scale);

    write!(
      formatter,
      "{}.{:0width$}",
      digits / divisor,
      digits % divisor,
      width = self.scale as usize
    )
  }
}
