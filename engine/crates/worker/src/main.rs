// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

mod protocol;
mod operations;

use std::io::{self, BufRead, Read, Write};
use protocol::{MAX_FRAME, VERSION, decode, encode, valid_id};

fn main() -> io::Result<()> {
  let mut input = String::new();
  io::stdin().lock().take(MAX_FRAME + 1).read_line(&mut input)?;
  let stdout = io::stdout();
  let mut output = stdout.lock();
  let mut send = |fields: &[&str]| -> io::Result<()> {
    writeln!(output, "{}", encode(fields))?;
    output.flush()
  };
  let request = if input.len() as u64 <= MAX_FRAME && input.ends_with('\n') { decode(&input) } else { None };
  let Some(fields) = request else {
    return send(&[VERSION, "", "error", "malformed"]);
  };
  let Some(id) = fields.get(1).filter(|id| valid_id(id)) else {
    return send(&[VERSION, "", "error", "malformed"]);
  };
  if fields.first().copied() != Some(VERSION) {
    return send(&[VERSION, id, "error", "version"]);
  }
  send(&[VERSION, id, "progress", "0", "1", "calculation"])?;
  match std::panic::catch_unwind(|| operations::calculate(&fields[2..])) {
    Ok(Ok(result)) => {
      send(&[VERSION, id, "progress", "1", "1", "calculation"])?;
      let mut response = vec![VERSION, id, "result"];
      response.extend(result.iter().map(String::as_str));
      send(&response)
    }
    Ok(Err(code)) => send(&[VERSION, id, "error", code]),
    Err(_) => send(&[VERSION, id, "error", "reference_mismatch"]),
  }
}
