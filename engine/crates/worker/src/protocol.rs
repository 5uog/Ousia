// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

pub const VERSION: &str = "1";
pub const MAX_FRAME: u64 = 131072;

pub const PROJECTION: &str = "projection";
pub const REFERENCE: &str = "reference";
pub const MONEY: &str = "money";
pub const ERROR: &str = "error";
pub const RESULT: &str = "result";
pub const PROGRESS: &str = "progress";
pub const CALCULATION: &str = "calculation";

pub const MALFORMED: &str = "malformed";
pub const VERSION_MISMATCH: &str = "version";
pub const UNKNOWN_OPERATION: &str = "unknown_operation";
pub const REFERENCE_MISMATCH: &str = "reference_mismatch";

const UUID_LENGTH: usize = 36;
const UUID_SEPARATOR_POSITIONS: [usize; 4] = [8, 13, 18, 23];

// The wire grammar is a JSON array of canonical ASCII strings. All tokens are
// identifiers or decimal literals, so escaping and arbitrary JSON objects are excluded.
fn token(value: &str) -> bool {
  value
    .bytes()
    .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'-' | b'_' | b'.' | b'+'))
}

pub fn decode(input: &str) -> Option<Vec<&str>> {
  let mut rest = input.trim().strip_prefix('[')?.trim_start();
  let mut fields = Vec::new();

  if rest == "]" {
    return Some(fields);
  }

  loop {
    rest = rest.strip_prefix('"')?;
    let (value, tail) = rest.split_once('"')?;

    if !token(value) {
      return None;
    }

    fields.push(value);
    rest = tail.trim_start();

    if rest == "]" {
      return Some(fields);
    }
    rest = rest.strip_prefix(',')?.trim_start();
  }
}

pub fn encode(fields: &[&str]) -> String {
  debug_assert!(fields.iter().all(|field| token(field)));
  format!(
    "[{}]",
    fields
      .iter()
      .map(|field| format!("\"{field}\""))
      .collect::<Vec<_>>()
      .join(",")
  )
}

pub fn valid_id(id: &str) -> bool {
  id.len() == UUID_LENGTH
    && id.bytes().enumerate().all(|(index, byte)| {
      if UUID_SEPARATOR_POSITIONS.contains(&index) {
        byte == b'-'
      } else {
        byte.is_ascii_hexdigit() && !byte.is_ascii_uppercase()
      }
    })
}
