// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

pub const VERSION: &str = "1";
pub const MAX_FRAME: u64 = 131072;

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
  id.len() == 36
    && id.bytes().enumerate().all(|(index, byte)| {
      if [8, 13, 18, 23].contains(&index) {
        byte == b'-'
      } else {
        byte.is_ascii_hexdigit() && !byte.is_ascii_uppercase()
      }
    })
}
