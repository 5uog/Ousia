// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

use std::{env, fs, path::PathBuf};

pub fn generate(sources: &[&str], fields: &[(&str, &str, &str)]) {
  let manifest = PathBuf::from(env::var_os("CARGO_MANIFEST_DIR").unwrap());
  println!("cargo:rerun-if-changed=../../build/runtime_contract.rs");
  let mut documents = Vec::new();

  for source in sources {
    let path = manifest.join(source);
    println!("cargo:rerun-if-changed={}", path.display());
    documents.push(fs::read_to_string(path).unwrap());
  }

  let mut output = String::new();

  for (constant, key, ty) in fields {
    let lines = documents.iter().flat_map(|document| document.lines());
    let mut matches = lines.filter_map(|line| {
      let (name, value) = line.trim().split_once(':')?;
      (name.trim().trim_matches('"') == *key).then(|| value.trim().trim_end_matches(','))
    });
    let value = matches.next().unwrap();
    assert!(matches.next().is_none());
    let value = match *ty {
      "u32" => value.parse::<u32>().unwrap().to_string(),
      "u64" => value.parse::<u64>().unwrap().to_string(),
      "&str" => format!("{:?}", value.strip_prefix('"').unwrap().strip_suffix('"').unwrap()),
      _ => unreachable!(),
    };
    output.push_str(&format!("pub const {constant}: {ty} = {value};\n"));
  }

  fs::write(PathBuf::from(env::var_os("OUT_DIR").unwrap()).join("runtime_contract.rs"), output).unwrap();
}

pub fn generate_error_codes(symbols: &[&str]) {
  generate_identifiers("../../../src/constants/data/worker-errors.json", "error_codes.rs", symbols);
}

pub fn generate_identifiers(source: &str, output_file: &str, symbols: &[&str]) {
  let manifest = PathBuf::from(env::var_os("CARGO_MANIFEST_DIR").unwrap());
  let path = manifest.join(source);
  println!("cargo:rerun-if-changed={}", path.display());
  let document = fs::read_to_string(path).unwrap();
  let mut output = String::new();

  for symbol in symbols {
    let mut matched = None;

    for line in document.lines() {
      let Some((code, value)) = line.trim().split_once(':') else {
        continue;
      };
      let name = value.trim().trim_end_matches(',').trim_matches('"');

      if name == *symbol {
        let code = code.trim().strip_prefix('"').unwrap().strip_suffix('"').unwrap();
        assert!(!code.is_empty() && code.bytes().all(|byte| byte.is_ascii_lowercase() || byte == b'_'));
        assert!(matched.replace(code).is_none());
      }
    }

    output.push_str(&format!("pub const {symbol}: &str = {:?};\n", matched.unwrap()));
  }

  fs::write(PathBuf::from(env::var_os("OUT_DIR").unwrap()).join(output_file), output).unwrap();
}
