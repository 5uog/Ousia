// SPDX-FileCopyrightText: 2026 Kento Konishi
// SPDX-License-Identifier: LicenseRef-All-Rights-Reserved

#[path = "../../build/runtime_contract.rs"]
mod runtime_contract;

fn main() {
  runtime_contract::generate(&["../../../src/config/runtime/data/limits.json", "../../../src/constants/data/worker-protocol.json"], &[("VERSION", "protocolVersion", "&str"), ("MAX_FRAME", "maxFrameBytes", "u64"), ("MIN_MONTHS", "minimumMonths", "u32"), ("MAX_MONTHS", "maximumMonths", "u32"), ("PROGRESS_INTERVAL", "progressInterval", "u32"), ("RATE_SCALE_REDUCTION", "rateScaleReduction", "u32")]);
  runtime_contract::generate_error_codes(&["MALFORMED", "VERSION_MISMATCH", "UNKNOWN_OPERATION", "REFERENCE_MISMATCH"]);
  runtime_contract::generate_identifiers("../../../src/constants/data/worker-rounding.json", "rounding_modes.rs", &["HALF_EVEN", "TOWARD_ZERO", "FLOOR", "CEILING"]);
  runtime_contract::generate_identifiers("../../../src/constants/data/worker-kinds.json", "worker_kinds.rs", &["ADD", "MULTIPLY", "REFERENCE", "PROJECTION", "MONEY", "ERROR", "RESULT", "PROGRESS", "CALCULATION"]);
}
