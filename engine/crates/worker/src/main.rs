// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

mod config;
mod operations;
mod projection;
mod protocol;

use protocol::{
  CALCULATION, ERROR, MALFORMED, MAX_FRAME, PROGRESS, PROJECTION, REFERENCE_MISMATCH, RESULT,
  VERSION, VERSION_MISMATCH, decode, encode, valid_id,
};
use std::io::{self, BufRead, Read, Write};

fn main() -> io::Result<()> {
  let mut input = String::new();
  io::stdin()
    .lock()
    .take(MAX_FRAME + 1)
    .read_line(&mut input)?;

  let stdout = io::stdout();
  let mut output = stdout.lock();
  let mut send = |fields: &[&str]| -> io::Result<()> {
    writeln!(output, "{}", encode(fields))?;
    output.flush()
  };

  let request = if input.len() as u64 <= MAX_FRAME && input.ends_with('\n') {
    decode(&input)
  } else {
    None
  };

  let Some(fields) = request else {
    return send(&[VERSION, "", ERROR, MALFORMED]);
  };
  let Some(id) = fields.get(1).filter(|id| valid_id(id)) else {
    return send(&[VERSION, "", ERROR, MALFORMED]);
  };

  if fields.first().copied() != Some(VERSION) {
    return send(&[VERSION, id, ERROR, VERSION_MISMATCH]);
  }

  let is_projection = fields.get(2).copied() == Some(PROJECTION);
  let mut progress = |processed: u32, total: u32| {
    send(&[
      VERSION,
      id,
      PROGRESS,
      &processed.to_string(),
      &total.to_string(),
      CALCULATION,
    ])
    .map_err(|_| REFERENCE_MISMATCH)
  };

  let calculation = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
    if is_projection {
      projection::calculate(&fields[3..], &mut progress)
    } else {
      progress(0, 1)?;

      let result = operations::calculate(&fields[2..])?;
      progress(1, 1)?;
      Ok(result)
    }
  }));

  match calculation {
    Ok(Ok(result)) => {
      let mut response = vec![VERSION, id, RESULT];
      response.extend(result.iter().map(String::as_str));

      send(&response)
    }
    Ok(Err(code)) => send(&[VERSION, id, ERROR, code]),
    Err(_) => send(&[VERSION, id, ERROR, REFERENCE_MISMATCH]),
  }
}
