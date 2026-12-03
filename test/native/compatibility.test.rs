// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

#[path = "market.test.rs"]
mod market;
#[path = "parquet.test.rs"]
mod parquet_probe;

fn main() -> Result<(), Box<dyn std::error::Error>> {
  let args: Vec<String> = std::env::args().skip(1).collect();
  match args.as_slice() {
    [command] if command == "math" => market::verify(),
    [command, path] if command == "write" => parquet_probe::write(path)?,
    [command, path] if command == "read" => parquet_probe::read(path)?,
    _ => return Err("compatibility.arguments".into()),
  }
  Ok(())
}
