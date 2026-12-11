// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

use std::{env, fs, path::PathBuf};

pub fn generate(fields: &[(&str, &str, &str)]) {
  let manifest = PathBuf::from(env::var_os("CARGO_MANIFEST_DIR").unwrap());
  let source = manifest.join("../../../src/config/runtime/data/protocol.json");
  println!("cargo:rerun-if-changed={}", source.display());
  println!("cargo:rerun-if-changed=../../build/runtime_contract.rs");
  let json = fs::read_to_string(source).unwrap();
  let mut output = String::new();

  for (constant, key, ty) in fields {
    let mut matches = json.lines().filter_map(|line| {
      let (name, value) = line.trim().split_once(':')?;
      (name.trim().trim_matches('"') == *key).then(|| value.trim().trim_end_matches(','))
    });
    let value = matches.next().unwrap();
    assert!(matches.next().is_none());
    let value = match *ty {
      "u32" => value.parse::<u32>().unwrap().to_string(),
      "u64" => value.parse::<u64>().unwrap().to_string(),
      "&str" => format!(
        "{:?}",
        value.strip_prefix('"').unwrap().strip_suffix('"').unwrap()
      ),
      _ => unreachable!(),
    };
    output.push_str(&format!("pub const {constant}: {ty} = {value};\n"));
  }

  fs::write(
    PathBuf::from(env::var_os("OUT_DIR").unwrap()).join("runtime_contract.rs"),
    output,
  )
  .unwrap();
}
